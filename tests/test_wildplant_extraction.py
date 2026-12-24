import json
import unittest

from scripts.extract_wildplant_profiles import REVIEWED_HEADINGS_PATH, cited_pages, extract_flower_period, parse_profiles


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

    def test_rechecked_species_heading_is_bound_to_book_and_page(self):
        text = "1. ホソパシンジュガヤ Seleria biflora 多年草。"
        for volume, pdf_page, printed_page, expected_name, expected_scientific in (
            (1, 139, 276, "ホソバシンジュガヤ", "Scleria biflora"),
            (1, 139, None, "ホソバシンジュガヤ", "Scleria biflora"),
            (1, 139, 277, "ホソパシンジュガヤ", "Seleria biflora"),
            (1, 138, None, "ホソパシンジュガヤ", "Seleria biflora"),
            (2, 139, 276, "ホソパシンジュガヤ", "Seleria biflora"),
        ):
            with self.subTest(volume=volume, pdf_page=pdf_page, printed_page=printed_page):
                pages = [(pdf_page, printed_page, text, True)]
                row, = parse_profiles(pages, f"日本の野生植物 第{volume}巻")
                self.assertEqual(row["plant_name"], expected_name)
                self.assertEqual(row["scientific_name"], expected_scientific)
                self.assertEqual(row["genus_scientific"], expected_scientific.split()[0])

    def test_each_reviewed_species_can_replay_its_original_heading(self):
        decisions = json.loads(REVIEWED_HEADINGS_PATH.read_text(encoding="utf-8"))
        profiles = [row for row in decisions if row["file"] == "plant_profiles.csv" and row["after"]]
        # Batch the specimen headings by book so all public taxonomic decisions are exercised.
        for volume in ("日本の野生植物 第1巻", "日本の野生植物 第2巻"):
            book = [row for row in profiles if row["source"] == volume and row["before"]["scientific_name"]]
            pages = []
            for record in book:
                before = record["before"]
                genus = before.get("genus_scientific", before["scientific_name"].split()[0])
                genus_jp = before.get("genus_jp", "")
                # Reset context at the start of each specimen, just as a new family does.
                family = before.get("family") or "テスト科"
                family_latin = before.get("family_latin") or "TESTACEAE"
                context = f"{family} {family_latin}\n"
                if genus_jp:
                    context += f"【1】{genus_jp} {genus}\n"
                text = context + f"1. {before['plant_name']} {before['scientific_name']} 多年草。"
                pages.append((int(record["pdf_page"]), cited_pages(record["page"])[0], text, True))
            result = parse_profiles(pages, volume)
            self.assertEqual(len(result), len(book))
            for expected, actual in zip(book, result):
                with self.subTest(record=expected["id"]):
                    for field in {"plant_name", "scientific_name", "genus_jp", "genus_scientific", "family", "family_latin"}:
                        if field in expected["after"]:
                            self.assertEqual(actual[field], expected["after"][field])

    def test_matching_vernacular_name_alone_does_not_change_taxonomy(self):
        tests = [
            ("【9】タブノキ属 Machilus\n1. シロダモ Neolitsea boninensis 多年草。", "Neolitsea boninensis", ""),
            ("【9】別属 Neolitsea\n1. シロダモ Neolitsea sericea 多年草。", "Neolitsea sericea", "別属"),
            ("【9】シロダモ属 Neolitsea\n1. シロダモ Neolitsea sericea 多年草。", "Neolitsea sericea", "シロダモ属"),
        ]
        for text, expected_scientific, expected_genus_name in tests:
            with self.subTest(text=text):
                row, = parse_profiles([(38, 75, text, True)], "日本の野生植物 第1巻")
                self.assertEqual(row["scientific_name"], expected_scientific)
                self.assertEqual(row["genus_jp"], expected_genus_name)
                self.assertNotIn("原本照合済み", row["extraction_method"])

    def test_original_spelling_replays_through_two_reviews_on_the_same_page(self):
        text = "8. ハクサンシャクナゲ Rhododendron brachyearpum D. Don ex G. Don 高さ1～2mの常緑低木。"
        row, = parse_profiles([(136, 270, text, True)], "日本の野生植物 第2巻")
        self.assertEqual(row["scientific_name"], "Rhododendron brachycarpum")
        self.assertEqual(row["genus_jp"], "ツツジ属")
        other_page, = parse_profiles([(136, 271, text, True)], "日本の野生植物 第2巻")
        self.assertEqual(other_page["scientific_name"], "Rhododendron brachyearpum")

    def test_extracting_selected_pages_does_not_carry_family_across_a_gap(self):
        first = "マメ科 FABACEAE\n【1】ソラマメ属 Vicia\n1. ソラマメ Vicia faba 多年草。"
        later = "1. ナス Solanum melongena 多年草。"
        _, row = parse_profiles([(20, 38, first, True), (30, 58, later, True)], "別資料")
        self.assertEqual(row["family"], "")
        self.assertEqual(row["genus_jp"], "")

    def test_family_repair_respects_an_unrecognized_family_context(self):
        species = "1. アケボノソウ Swertia bimaculata 多年草。"
        for header, expected in (
            ("アカネ科 RUBIACEAE", ("リンドウ科", "GENTIANACEAE")),
            ("", ("リンドウ科", "GENTIANACEAE")),
            ("別科 OTHERACEAE", ("別科", "OTHERACEAE")),
        ):
            with self.subTest(header=header):
                row, = parse_profiles([(157, 313, header + "\n" + species, True)], "日本の野生植物 第2巻")
                self.assertEqual((row["family"], row["family_latin"]), expected)

    def test_recorded_ocr_heading_uses_the_reviewed_infraspecific_name(self):
        text = "1.ネムノキ〔ネム］ Albizin julibrissin Durazz. var. julibrissin 高さ10m以上に達する落葉高木。"
        row, = parse_profiles([(222, 442, text, True)], "日本の野生植物 第1巻")
        self.assertEqual(row["scientific_name"], "Albizia julibrissin var. julibrissin")
        self.assertEqual(row["genus_scientific"], "Albizia")
        other_page, = parse_profiles([(222, 443, text, True)], "日本の野生植物 第1巻")
        self.assertEqual(other_page["scientific_name"], "Albizin julibrissin")
