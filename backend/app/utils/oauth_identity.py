"""Shared OAuth identity resolution for Google and Facebook sign-in.

The site is OAuth-only. Verified provider emails can claim an existing account
(for example a previously seeded admin) so there is no password lockout path.
"""
import re
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from .. import models as M

PROVIDER_LABELS = {'google': 'Google', 'neon_google': 'Google', 'facebook': 'Facebook'}


def valid_email(value):
    email = (value or '').strip().lower()
    if not isinstance(email, str) or len(email) > 320 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        raise HTTPException(401, 'The sign-in provider did not return a valid email address')
    return email


def resolve_oauth_user(db, *, provider, issuer, subject, email, name=None, avatar=None,
                       link_user_id=None, legacy_user=None, provider_id=None):
    label = PROVIDER_LABELS.get(provider, provider.title())
    subject = str(subject or '').strip()
    if not subject or len(subject) > 256:
        raise HTTPException(401, f'Missing or invalid {label} account identifier')
    email = valid_email(email)
    display_name = str(name or '').strip()[:120] or None
    avatar = str(avatar)[:500] if avatar else None
    identity = db.query(M.ExternalIdentity).filter_by(provider=provider, issuer=issuer, subject=subject).first()
    if identity:
        if link_user_id and identity.user_id != link_user_id:
            raise HTTPException(409, f'This {label} account is already linked to another account')
        user = db.get(M.User, identity.user_id)
        if not user:
            raise HTTPException(401, 'Account not found')
        if not user.email_verified:
            user.email_verified = True
        if avatar and not user.avatar_url:
            user.avatar_url = avatar
        if display_name and not user.name:
            user.name = display_name
        db.commit()
        db.refresh(user)
        return user

    if link_user_id:
        user = db.get(M.User, link_user_id)
        if not user:
            raise HTTPException(401, 'Account not found')
        existing = db.query(M.ExternalIdentity).filter_by(user_id=user.id, provider=provider, issuer=issuer).first()
        if existing and existing.subject != subject:
            raise HTTPException(409, f'A different {label} account is already linked to this account')
        db.add(M.ExternalIdentity(user_id=user.id, provider=provider, issuer=issuer, subject=subject, email=email))
        user.password_hash = None
        if not user.auth_provider or user.auth_provider in ('local', 'oauth'):
            user.auth_provider = provider
        if not user.provider_id:
            user.provider_id = provider_id or subject
        if avatar and not user.avatar_url:
            user.avatar_url = avatar
        if display_name and not user.name:
            user.name = display_name
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            existing = db.query(M.ExternalIdentity).filter_by(provider=provider, issuer=issuer, subject=subject).first()
            if existing and existing.user_id == link_user_id:
                return db.get(M.User, link_user_id)
            raise HTTPException(409, f'This {label} account is already linked to another account')
        db.refresh(user)
        return user

    user = legacy_user(db) if legacy_user else None
    if not user:
        user = db.query(M.User).filter(func.lower(M.User.email) == email).first()
        if user:
            linked = db.query(M.ExternalIdentity).filter_by(user_id=user.id, provider=provider, issuer=issuer).first()
            if linked and linked.subject != subject:
                raise HTTPException(409, f'A different {label} account is already linked to this email')
            # Verified OAuth email adopts the account; remove legacy password access.
            user.email_verified = True
            user.password_hash = None
            if not user.auth_provider or user.auth_provider in ('local', 'oauth'):
                user.auth_provider = provider
            if not user.provider_id:
                user.provider_id = provider_id or subject
            if display_name and not user.name:
                user.name = display_name
            if avatar and not user.avatar_url:
                user.avatar_url = avatar
    if not user:
        user = M.User(
            email=email, name=display_name, password_hash=None, auth_provider=provider,
            provider_id=provider_id or subject, email_verified=True, avatar_url=avatar, role='user',
        )
        db.add(user)
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            identity = db.query(M.ExternalIdentity).filter_by(provider=provider, issuer=issuer, subject=subject).first()
            if identity:
                return db.get(M.User, identity.user_id)
            raise HTTPException(409, 'An account already uses this email. Please sign in again.')

    if not db.query(M.ExternalIdentity).filter_by(provider=provider, issuer=issuer, subject=subject).first():
        db.add(M.ExternalIdentity(user_id=user.id, provider=provider, issuer=issuer, subject=subject, email=email))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        identity = db.query(M.ExternalIdentity).filter_by(provider=provider, issuer=issuer, subject=subject).first()
        if identity:
            return db.get(M.User, identity.user_id)
        raise HTTPException(409, 'Account linking changed. Please sign in again.')
    db.refresh(user)
    return user
