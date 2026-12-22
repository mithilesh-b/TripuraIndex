"""Category business rules, runnable with unittest without third-party packages."""
import datetime as dt
from pathlib import Path
from types import SimpleNamespace
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.job_categories import category_counts, is_active, job_categories, notice_type

TODAY = dt.date(2026, 12, 19)


def job(title, **values):
    fields = dict(title=title, organization="", job_type="government", status="published",
                  evidence={}, deadline=TODAY + dt.timedelta(days=10), application_start=None,
                  source_url=None, notification_url=None, apply_url=None)
    fields.update(values)
    return SimpleNamespace(**fields)


class RecruitmentCategoriesTest(unittest.TestCase):
    def test_tripura_teaching_can_belong_to_two_sectors(self):
        self.assertEqual(job_categories(job("T-TET teacher recruitment", organization="TRBT")), ["tripura-government", "teaching"])

    def test_central_recruitment_in_tripura_is_not_state_recruitment(self):
        categories = job_categories(job("SSC recruitment in Tripura"))
        self.assertIn("central-government", categories)
        self.assertNotIn("tripura-government", categories)

    def test_police_and_defence_include_state_and_central_notices(self):
        self.assertEqual(job_categories(job("Tripura Police constable recruitment")), ["tripura-government", "police-defence"])
        self.assertEqual(job_categories(job("CRPF recruitment")), ["central-government", "police-defence"])

    def test_official_source_host_can_identify_a_sector(self):
        self.assertIn("tripura-government", job_categories(job("Group C recruitment", source_url="https://employment.tripura.gov.in/jobs")))
        self.assertIn("central-government", job_categories(job("Graduate recruitment", source_url="https://ssc.gov.in/notices")))

    def test_sector_classification_and_published_totals(self):
        from app.job_categories import category_statistics
        jobs = [job("Assistant", source_url="https://tpsc.onlinetripura.in/jobs", deadline=None),
                job("India Post recruitment in Tripura"),
                job("কেন্দ্রীয় সরকার নিয়োগ ত্রিপুরা", deadline=None),
                job("Walk-in interview", source_url="https://www.drdo.gov.in/details"),
                job("Tripura result"), job("TPSC jobs", status="pending")]
        counts, totals = category_statistics(jobs, TODAY)
        self.assertEqual(totals["central-government"], 3)
        self.assertEqual(counts["central-government"], 2)
        self.assertEqual(totals["tripura-government"], 1)
        self.assertEqual(counts["tripura-government"], 0)
        self.assertEqual(totals["results"], 1)

    def test_unknown_government_origin_is_not_invented(self):
        self.assertEqual(job_categories(job("Recruitment notification")), [])
        self.assertEqual(job_categories(job("Recruitment notification", source_url="http://[invalid")), [])

    def test_results_are_updates_even_with_future_deadlines(self):
        for title in ("TRBT TET final result", "TPSC answer key", "JRBT merit list", "List of selected candidates", "TET scorecard"):
            with self.subTest(title=title):
                record = job(title)
                self.assertEqual(notice_type(record), "result")
                self.assertEqual(job_categories(record), ["results"])
                self.assertFalse(is_active(record, TODAY))

    def test_admit_cards_are_not_open_vacancies(self):
        for title in ("TRBT TET admit card", "TPSC hall ticket", "Interview Admission Certificate for Group-C"):
            with self.subTest(title=title):
                self.assertEqual(job_categories(job(title)), ["admit-cards"])
                self.assertFalse(is_active(job(title), TODAY))

    def test_old_import_defaults_are_reclassified_but_locked_overrides_survive(self):
        record = job("Provisional Admission Certificate of written examination for recruitment",
                     evidence={"ingestion_item_id": "previous", "notice_type": "recruitment"})
        self.assertEqual(job_categories(record), ["admit-cards"])
        self.assertFalse(is_active(record, TODAY))
        record.evidence["notice_type_locked"] = True
        self.assertEqual(notice_type(record), "recruitment")

    def test_private_and_walk_in_jobs(self):
        self.assertEqual(job_categories(job("Sales recruitment in Tripura", job_type="private")), ["private"])
        self.assertIn("private", job_categories(job("NHM Tripura walk-in interview")))

    def test_editor_can_override_inference(self):
        self.assertEqual(job_categories(job("Assistant recruitment", evidence={"job_category": "teaching"})), ["teaching"])
        self.assertEqual(job_categories(job("Examination update", evidence={"job_category": "results"})), ["results"])
        self.assertEqual(notice_type(job("Results processing assistant recruitment", evidence={"notice_type": "recruitment"})), "recruitment")

    def test_active_requires_verified_dates_and_publication(self):
        self.assertTrue(is_active(job("TPSC recruitment", deadline=TODAY), TODAY))
        for values in ({"deadline": None}, {"deadline": TODAY-dt.timedelta(days=1)}, {"application_start": TODAY+dt.timedelta(days=1)}, {"status": "pending"}, {"status": "expired"}):
            with self.subTest(values=values):
                self.assertFalse(is_active(job("TPSC recruitment", **values), TODAY))

    def test_counts_exclude_unverified_closed_and_unpublished_jobs(self):
        records = [job("TRBT TET recruitment"), job("TPSC recruitment", deadline=None),
                   job("TPSC recruitment", deadline=TODAY-dt.timedelta(days=1)),
                   job("TPSC recruitment", status="pending"), job("TPSC result"),
                   job("TPSC result", status="pending"), job("TPSC admit card")]
        counts = category_counts(records, TODAY)
        self.assertEqual(counts["tripura-government"], 1)
        self.assertEqual(counts["teaching"], 1)
        self.assertEqual(counts["results"], 1)
        self.assertEqual(counts["admit-cards"], 1)


if __name__ == "__main__":
    unittest.main()
