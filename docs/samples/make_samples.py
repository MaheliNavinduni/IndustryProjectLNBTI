"""Creates the two SAMPLE files in this folder. Every number is invented.

They exist only to demonstrate the import and prediction pages. They are not
records of the client. When you import them, tick "This is invented sample data".

Run from this folder:  python make_samples.py      (needs: pip install pillow)
"""
import csv
import math
import random
from calendar import monthrange
from datetime import date

from PIL import Image, ImageDraw, ImageFont

random.seed(2026)
# name: (price, usual units per month)
PRODUCTS = {
    "Classic Blanc": (3000, 22),
    "Estate Grape": (3500, 17),
    "Heritage Red": (3500, 26),
    "Island King": (2500, 12),
    "Burgundy Wine Glass": (600, 9),
    "Coupe Wine Glass": (650, 7),
    "Ribbed Wine Glass": (650, 6),
    "Stemless Wine Glass": (500, 10),
    "White Wine Glass": (600, 8),
}
# December and April (festival months) sell more.
SEASON = {1: 0.9, 2: 1.05, 3: 0.95, 4: 1.35, 5: 0.9, 6: 0.85, 7: 0.9, 8: 1.0, 9: 0.9, 10: 1.0, 11: 1.1, 12: 1.6}


def sales_rows():
    for index in range(24):
        year, month = 2024 + (index + 11) // 12, (index + 11) % 12 + 1
        for product, (price, usual) in PRODUCTS.items():
            left = max(1, round(usual * SEASON[month] * (1 + index * 0.008) * random.uniform(0.85, 1.15)))
            while left:
                quantity = min(left, random.randint(2, 8))
                left -= quantity
                yield [date(year, month, random.randint(1, monthrange(year, month)[1])), product, quantity, quantity * price]


def write_csv():
    rows = sorted(sales_rows())
    with open("sample-historical-sales.csv", "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["Date", "Product", "Quantity", "Amount", "Reference"])
        for number, row in enumerate(rows, 1):
            writer.writerow([*row, f"SAMPLE-{number:04d}"])
    print(len(rows), "sample rows")


def write_page():
    lines = [
        ("SB-101", "03/11/2024", "Heritage Red", 2), ("SB-102", "05/11/2024", "Classic Blanc", 1),
        ("SB-103", "08/11/2024", "Estate Grape", 3), ("SB-104", "12/11/2024", "Island King", 1),
        ("SB-105", "16/11/2024", "White Wine Glass", 4), ("SB-106", "21/11/2024", "Heritage Red", 5),
        ("SB-107", "25/11/2024", "Stemless Wine Glass", 6), ("SB-108", "29/11/2024", "Classic Blanc", 2),
    ]
    image = Image.new("L", (1700, 1150), 250)
    draw = ImageDraw.Draw(image)
    title, text = ImageFont.truetype("arial.ttf", 46), ImageFont.truetype("arial.ttf", 36)
    draw.text((90, 60), "SAMPLE SALES BOOK - NOT A REAL RECORD", font=title, fill=25)
    columns = (90, 290, 560, 1130, 1330)
    for x, heading in zip(columns, ("Ref", "Date", "Product", "Qty", "Amount")):
        draw.text((x, 170), heading, font=text, fill=25)
    for index, (reference, day, product, quantity) in enumerate(lines):
        y = 250 + index * 90
        amount = f"{PRODUCTS[product][0] * quantity:,}.00"
        for x, value in zip(columns, (reference, day, product, str(quantity), amount)):
            draw.text((x, y), value, font=text, fill=30)
    image = image.rotate(0.4, fillcolor=250, resample=Image.BICUBIC)
    image.save("sample-sales-book-page.png", optimize=True)


write_csv()
write_page()
