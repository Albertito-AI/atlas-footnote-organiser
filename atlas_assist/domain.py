"""Check a batch of citation occurrences before formatting, without resolving identifiers."""

import re
import unicodedata
from urllib.parse import urlsplit

DESCRIPTION = (
    "Check citation fields for conflicting DOI and SSRN identifiers, duplicate identifiers "
    "with different titles, withdrawal labels and page locators outside a printed range. "
    "Supply one object per occurrence. No external lookup."
)
_FIELDS = {k: {"type": "string", "maxLength": n} for k, n in (
    ("title", 600), ("DOI", 250), ("URL", 800), ("page", 60), ("locator", 60))}
_FIELDS["label"] = {"type": "string", "enum": ["page", "paragraph", "chapter", "section"]}
SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["citations"],
    "properties": {"citations": {
        "type": "array", "minItems": 1, "maxItems": 40,
        "items": {"type": "object", "required": ["title"], "properties": _FIELDS,
                  "additionalProperties": False},
    }},
}
EXAMPLE = {"citations": [
    {"title": "Example study", "page": "193–200", "label": "page", "locator": "194"},
    {"title": "Example study", "page": "193–200", "label": "page", "locator": "204"},
]}


def _range(text):
    match = re.fullmatch(r"([1-9][0-9]{0,6})(?:\s*[-–]\s*([1-9][0-9]{0,6}))?", text.strip())
    if match:
        return int(match[1]), int(match[2] or match[1])
    return None


def _url_identifier(url):
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"}:
        raise ValueError
    if parts.netloc.lower() in {"doi.org", "dx.doi.org"}:
        return parts.path.removeprefix("/").lower()
    if parts.netloc.lower() in {"ssrn.com", "www.ssrn.com", "papers.ssrn.com"}:
        match = re.fullmatch(r"/abstract=([0-9]+)/?", parts.path, re.I)
        if parts.path.lower() == "/sol3/papers.cfm":
            match = re.fullmatch(r"abstract_id=([0-9]+)", parts.query, re.I)
        if match:
            return "10.2139/ssrn." + match[1]
        raise ValueError
    return None


def analyse(data: dict) -> dict:
    seen, findings = {}, []
    for row, item in enumerate(data["citations"], 1):
        flags = []
        title = " ".join(unicodedata.normalize("NFC", item["title"]).casefold().split())
        if not title:
            flags.append("Supply the published title.")
        if re.search(r"\b(withdrawn|retracted)\b", title):
            flags.append("Preserve the status label and check the publisher's notice.")
        doi = re.sub(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", "",
                     item.get("DOI", "").strip().lower())
        try:
            linked = _url_identifier(item["URL"].strip()) if item.get("URL") else None
        except ValueError:
            linked = None
            flags.append("Check the URL and its identifier manually.")
        if doi and linked and doi != linked:
            flags.append("DOI and linked identifier differ. Check for distinct versions.")
        else:
            key = doi or linked
            if key and re.fullmatch(r"10\.[0-9]{4,9}/\S+", key):
                previous, prior_title = seen.setdefault(key, (row, title))
                if prior_title != title:
                    flags.append(f"Same identifier as row {previous} with a different title.")
            elif key is not None or item.get("DOI"):
                flags.append("Inspect the identifier format.")
        if item.get("label") == "page" and item.get("locator"):
            pages, locator = _range(item.get("page", "")), _range(item["locator"])
            if not pages or not locator or pages[0] > pages[1] or locator[0] > locator[1]:
                flags.append("Check the full printed span and page locator manually.")
            elif locator[0] < pages[0] or locator[1] > pages[1]:
                flags.append("Page locator falls outside the supplied printed span.")
        if flags:
            findings.append({"row": row, "review": flags})
    return {
        "occurrences": len(data["citations"]), "findings": findings,
        "scope": "One-based rows. Only explicit page labels and ordinary numeric spans are compared. "
                 "Check the source and pinpoint before citing. Link availability and identity remain unverified.",
    }
