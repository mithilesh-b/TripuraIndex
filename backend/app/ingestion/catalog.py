"""The owner's requested sources. Public metadata only for publishers."""

PROFILES = (
    dict(domain="ttdcl.tripura.cloud", name="Tripura Tourism Development Corporation", kind="tourism",
         official=True, adapter="auto", starts=["/destination.php"]),
    dict(domain="tpsc.onlinetripura.in", name="TPSC Online", kind="jobs", official=True,
         adapter="auto", organisation="Tripura Public Service Commission",
         extra_hosts=["tpsc.tripura.gov.in"], starts=["/"], start_urls=["https://tpsc.tripura.gov.in/", "https://tpsc.onlinetripura.in/"]),
    dict(domain="jrbtripura.com", name="JRBT Tripura", kind="jobs", official=False,
         adapter="auto", organisation="Joint Recruitment Board Tripura", starts=["/"], start_urls=["https://employment.tripura.gov.in/", "https://jrbtripura.com/"],
         note="Historically linked by the government; review current ownership before enabling automatic job publication."),
    dict(domain="recruitment.industriestripura.in", name="Industries & Commerce Recruitment", kind="jobs", official=True,
         adapter="auto", organisation="Department of Industries & Commerce, Tripura",
         extra_hosts=["industries.tripura.gov.in", "industriestripura.in"], starts=["/"]),
    dict(domain="tripura.gov.in", name="Tripura State Recruitment Portal", kind="jobs", official=True,
         adapter="auto", starts=["/recruitments"]),
    dict(domain="drdo.gov.in", name="DRDO vacancies", kind="jobs", official=True,
         adapter="auto", organisation="Defence Research and Development Organisation (DRDO)",
         start_urls=["https://www.drdo.gov.in/drdo/en/offerings/vacancies"]),
    dict(domain="tripurajobportal.com", name="Tripura Job Portal", kind="jobs", official=False, adapter="auto", starts=["/", "/feed/"]),
    dict(domain="tripuracareer.in", name="Tripura Career", kind="jobs", official=False, adapter="auto", starts=["/", "/feed/"]),
    dict(domain="jobstripura.com", name="Jobs Tripura", kind="jobs", official=False, adapter="auto", starts=["/", "/feed/"]),
    dict(domain="tripuratimes.com", name="Tripura Times", kind="news", official=False, adapter="auto",
         starts=["/", "/News/Tripura-News-4.html", "/News/Northeast-News-3.html", "/News/National-News-1.html", "/News/International-News-2.html"]),
    dict(domain="tripurachronicle.in", name="Tripura Chronicle", kind="news", official=False, adapter="auto",
         starts=["/feed/", "/", "/local-news/", "/national-news/", "/category/top-news/"]),
    dict(domain="tripurainfo.com", name="Tripura Info", kind="news", official=False, adapter="auto", starts=["/"]),
    dict(domain="tripurainfoway.com", name="Tripura Infoway", kind="news", official=False, adapter="auto", starts=["/"]),
    dict(domain="jagarantripura.com", name="Jagaran Tripura", kind="news", official=False, adapter="auto",
         starts=["/feed/", "/", "/category/tripura/feed/", "/category/north-east/feed/", "/category/mainslideshow/feed/"]),
)

OFFICIAL_DOCUMENT_HOSTS = (
    "tripura.gov.in", "tpsc.tripura.gov.in", "trb.tripura.gov.in",
    "employment.tripura.gov.in", "industries.tripura.gov.in",
    "recruitment.industriestripura.in", "tpsc.onlinetripura.in",
)
