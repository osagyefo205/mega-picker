import contextlib
import datetime as dt
import io
import os
import tempfile
import unittest

import update as u


def row(day, nums, mega, extra=""):
    return (f"<tr><td class=draw_date2>{day}</td><td><b><font>{nums} "
            f"<font class=grey2>MB:</font><font color=red>{mega}</font></font></b>{extra}</td></tr>")


class Parse(unittest.TestCase):
    def test_normal_row(self):
        page = row("Fri Nov 27, 2026", "08-16-18-33-48", "19")
        self.assertEqual(u.parse(page, 2026, 11), {"2026-11-27": [8, 16, 18, 33, 48, 19]})

    def test_multiplier_is_ignored(self):
        page = row("Tue Jun 23, 2020", "06-20-37-40-48", "15", " x 3")
        self.assertEqual(u.parse(page, 2020, 6), {"2020-06-23": [6, 20, 37, 40, 48, 15]})

    def test_fallback_page_gives_nothing(self):
        page = row("Fri Dec 11, 2026", "10-19-33-40-41", "01")
        self.assertEqual(u.parse(page, 2010, 6), {})

    def test_impossible_numbers(self):
        for nums, mega in (("08-08-18-33-48", "19"), ("08-16-18-33-71", "19"), ("08-16-18-33-48", "25")):
            with self.assertRaises(ValueError):
                u.parse(row("Fri Nov 27, 2026", nums, mega), 2026, 11)

    def test_mega_ball_25_allowed_before_change(self):
        page = row("Fri Apr 04, 2025", "11-28-35-37-69", "25")
        self.assertEqual(u.parse(page, 2025, 4)["2025-04-04"][-1], 25)


class Lotto649(unittest.TestCase):
    def row(self, nums, bonus):
        return (f"<tr><td>Sat Nov 28, 2026</td><td><b>{nums} <font>BB:</font><font> {bonus}</font></b></td></tr>")

    def test_normal_row(self):
        self.assertEqual(u.parse(self.row("09-15-19-22-37-46", "14"), 2026, 11, u.LOTTO),
                         {"2026-11-28": [9, 15, 19, 22, 37, 46, 14]})

    def test_impossible_numbers(self):
        for nums, bonus in (("09-09-19-22-37-46", "14"), ("09-15-19-22-37-50", "14"),
                            ("09-15-19-22-37-46", "46"), ("09-15-19-22-37-46", "50")):
            with self.assertRaises(ValueError):
                u.parse(self.row(nums, bonus), 2026, 11, u.LOTTO)

    def test_other_game_gives_nothing(self):
        self.assertEqual(u.parse(row("Fri Nov 27, 2026", "08-16-18-33-48", "19"), 2026, 11, u.LOTTO), {})


class DailyGrand(unittest.TestCase):
    def row(self, nums, grand):
        return f"<tr><td>Mon Dec 14, 2026</td><td><b>{nums} <font>:</font><font> {grand}</font></b></td></tr>"

    def test_normal_row(self):
        self.assertEqual(u.parse(self.row("13-27-30-32-36", "04"), 2026, 12, u.DAILY),
                         {"2026-12-14": [13, 27, 30, 32, 36, 4]})

    def test_same_grand_number_as_main_number_is_allowed(self):
        self.assertEqual(u.parse(self.row("04-27-30-32-36", "04"), 2026, 12, u.DAILY)["2026-12-14"][-1], 4)

    def test_impossible_numbers(self):
        for nums, grand in (("13-13-30-32-36", "04"), ("13-27-30-32-50", "04"), ("13-27-30-32-36", "08")):
            with self.assertRaises(ValueError):
                u.parse(self.row(nums, grand), 2026, 12, u.DAILY)

    def test_other_games_give_nothing(self):
        for other in (row("Mon Dec 14, 2026", "08-16-18-33-48", "07"), Lotto649().row("09-15-19-22-37-46", "07").replace("Sat Nov 28", "Mon Dec 14")):
            self.assertEqual(u.parse(other, 2026, 12, u.DAILY), {})


class Update(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = os.path.join(folder.name, "draws.js")
        self.csv = os.path.join(folder.name, "history.csv")
        with open(self.path, "w") as f:
            f.write(f"<a>{u.START}[]{u.END}<b>")

    def run_update(self, get):
        with contextlib.redirect_stdout(io.StringIO()):
            return u.update(u.MEGA, self.path, self.csv, today=dt.date(2026, 11, 30), get=get, pause=0)

    def read(self):
        with open(self.path) as f:
            return f.read()

    def test_second_run_adds_nothing(self):
        page = row("Fri Nov 27, 2026", "08-16-18-33-48", "19")
        self.assertEqual(self.run_update(lambda y, m, g: page), 1)
        first = self.read()
        self.assertTrue(first.startswith("<a>") and first.endswith("<b>"))
        self.assertEqual(self.run_update(lambda y, m, g: page), 0)
        self.assertEqual(self.read(), first)

    def test_csv_matches_draws(self):
        page = row("Fri Nov 27, 2026", "08-16-18-33-48", "19")
        self.run_update(lambda y, m, g: page)
        with open(self.csv) as f:
            self.assertEqual(f.read().splitlines(), [
                "date,ball1,ball2,ball3,ball4,ball5,mega_ball", "2026-11-27,8,16,18,33,48,19"])

    def test_failed_fetch_changes_nothing(self):
        def fail(y, m, g):
            raise OSError("offline")
        before = self.read()
        with self.assertRaises(OSError):
            self.run_update(fail)
        self.assertEqual(self.read(), before)
        self.assertFalse(os.path.exists(self.csv))


if __name__ == "__main__":
    unittest.main()
