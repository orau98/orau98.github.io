import unittest

from scripts.extract_wildplant_profiles import extract_flower_period, parse_profiles


class WildplantExtractionTest(unittest.TestCase):
    def test_flowering_keeps_the_qualifier_after_the_comma(self):
        expected = "3～6月だが、他の時期にも閉鎖花を多くつける"
        self.assertEqual(extract_flower_period(f"花期は{expected}。花冠は紅紫色。"), expected)
        self.assertEqual(extract_flower_period("花期は3～6月"), "3～6月")

    def test_an_incomplete_statement_is_left_for_page_review(self):
        for text in ("花期は3～6月だが、", "花期は3～6月だが、他の時期にも閉鎖",
                     "花期は7ーカタバミ科587。", "花期は早い。", "花期は4～6月だが、" + "花" * 100 + "。"):
            with self.subTest(text=text):
                self.assertEqual(extract_flower_period(text), "")

    def test_a_missed_heading_does_not_assign_the_previous_genus(self):
        text = ("【22】シキクンソウ属 Suzukia\n1. テストソウ Lamium album 花期は4月。\n"
                "（23］オドリコソウ属Lamium L.\n2．ホトケノザ Lamium amplexicaule 花期は3～6月。")
        rows = parse_profiles([(206, 411, text, True)], "日本の野生植物 第2巻")
        self.assertEqual([(row["genus_jp"], row["genus_scientific"]) for row in rows],
                         [("", "Lamium"), ("オドリコソウ属", "Lamium")])
