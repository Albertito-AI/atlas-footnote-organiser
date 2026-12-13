import unittest

from domain import EXAMPLE, analyse


class CitationTests(unittest.TestCase):
    def test_page_range_and_paragraph_are_distinct(self):
        rows = EXAMPLE["citations"]
        result = analyse({"citations": rows + [dict(rows[1], label="paragraph")]})
        self.assertEqual([r["row"] for r in result["findings"]], [2])

    def test_normalised_unicode_and_ssrn_identity(self):
        records = [{"title": "Café", "URL": "https://ssrn.com/abstract=123"},
                   {"title": "Cafe\u0301", "DOI": "https://doi.org/10.2139/SSRN.123"},
                   {"title": "Different", "URL": "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=123"}]
        result = analyse({"citations": records})
        self.assertEqual(len(result["findings"]), 1)
        self.assertIn("row 1", result["findings"][0]["review"][0])

    def test_conflict_preserves_status(self):
        item = {"title": "WITHDRAWN: Example", "DOI": "10.2139/ssrn.1",
                "URL": "https://ssrn.com/abstract=2"}
        self.assertEqual(len(analyse({"citations": [item]})["findings"][0]["review"]), 2)

    def test_unparseable_url_and_abbreviated_pages(self):
        item = {"title": "Example", "URL": "https://[", "label": "page",
                "page": "193-99", "locator": "194"}
        self.assertEqual(len(analyse({"citations": [item]})["findings"][0]["review"]), 2)
