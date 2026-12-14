#!/usr/bin/env python3
"""Build availability.json from the Memory Lane booking spreadsheet.

Usage: python3 build_availability.py <spreadsheet.xlsx> <availability.json> [--season 2027]

Rules:
- Sheet1 = Main House (rate in column I), Sheet2 = Cottage (rate in column G).
- A row with a month name in column A (May, June, ...) sets the month.
- A row like "2nd-9th" in column A is a stay from that day to the end day. Any length works
  (split weeks like "3rd-6th", Sat-Sat like "1st-8th"). An end day lower than the start day
  rolls into the next month ("29th-5th").
- Anything in column B (guest name) = booked.
Only guest-free fields are written (dates, rate, booked/open) -- no names or contact info.
Exits 0 and prints CHANGED or UNCHANGED (the "updated" date is ignored when comparing).
"""
import datetime as dt
import json
import re
import sys

import openpyxl

MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july",
     "august", "september", "october", "november", "december"], 1)}
RATE_COL = {"main": 8, "cottage": 6}  # zero-based: I and G


def rate_of(v):
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).replace("$", "").replace(",", "").strip())
    except ValueError:
        return None


def weeks(ws, key, season):
    out, month = [], None
    for row in ws.iter_rows(min_row=3, values_only=True):
        a = str(row[0]).strip().lower() if row[0] is not None else ""
        if a in MONTHS:
            month = MONTHS[a]
            continue
        m = re.match(r"\D*?(\d{1,2})\s*(?:st|nd|rd|th)?\s*[-\u2013\u2014to ]+\D*?(\d{1,2})", a)
        if not m or month is None:
            continue
        sd, ed = int(m.group(1)), int(m.group(2))
        start = dt.date(season, month, sd)
        if ed > sd:
            end = dt.date(season, month, ed)
        else:
            nm, ny = (month % 12) + 1, season + (month == 12)
            end = dt.date(ny, nm, ed)
        if not 1 <= (end - start).days <= 14:
            sys.exit(f"ERROR: {ws.title} row '{row[0]}' gives a {(end - start).days}-night stay. Not writing.")
        name = row[1]
        booked = name is not None and str(name).strip() != ""
        out.append({
            "start": start.isoformat(),
            "end": end.isoformat(),
            "rate": rate_of(row[RATE_COL[key]]),
            "status": "booked" if booked else "open",
        })
    for a, b in zip(out, out[1:]):
        if b["start"] < a["end"]:
            sys.exit(f"ERROR: {ws.title}: {a['start']}-{a['end']} overlaps {b['start']}-{b['end']}. Not writing.")
    return out


def main():
    src, dst = sys.argv[1], sys.argv[2]
    season = int(sys.argv[sys.argv.index("--season") + 1]) if "--season" in sys.argv else 2027
    wb = openpyxl.load_workbook(src, data_only=True, read_only=True)
    sheets = wb.worksheets
    new = {
        "updated": dt.date.today().isoformat(),
        "season": season,
        "main": weeks(sheets[0], "main", season),
        "cottage": weeks(sheets[1], "cottage", season),
    }
    if not new["main"] or not new["cottage"]:
        sys.exit("ERROR: no weeks found -- spreadsheet layout changed? Not writing.")
    try:
        old = json.load(open(dst))
    except (OSError, ValueError):
        old = {}
    strip = lambda d: {k: v for k, v in d.items() if k != "updated"}
    if strip(old) == strip(new):
        print("UNCHANGED")
        return
    with open(dst, "w") as f:
        json.dump(new, f, indent=1)
        f.write("\n")
    print("CHANGED")


if __name__ == "__main__":
    main()
