# Historical sales, OCR and prediction

The Business Manager brings in old sales records, checks them, and then trains a model that estimates the units each product will sell per month.

## 1. Import

Open **Historical sales** and upload a file.

**CSV file.** The first row must name the columns. Needed: date, product, quantity and amount. Optional: order reference. From Excel, choose **Save As** and then **CSV UTF-8**. [sample-historical-sales.csv](samples/sample-historical-sales.csv) shows the format.

**Photo or scan** (JPG, PNG or WEBP). The API reads the text with Tesseract, a free OCR program that runs on your own computer, so the records are not sent anywhere. Printed pages work well. **Handwriting is mostly read wrongly**, so type handwritten books into a CSV file instead.

## 2. Check and correct

Nothing is saved as a sales record yet. Every row is checked for:

- a real date that is not in the future
- a product that exists. Similar spellings are suggested
- a quantity and an amount above zero
- the same sale appearing twice, in this file or in older imports

Rows with problems are marked. Correct them, leave them out, or confirm that a repeated row is correct. The records can be saved only when no problem is left.

Tick **This is invented sample data, not real sales** when the numbers are invented, such as the files in `docs/samples`.

## 3. Train and predict

Open **Sales prediction**, choose **Real sales** or **Sample data**, and press **Train and predict**. Real sales are the imported records plus confirmed website orders. The two sources are never mixed, and every prediction from sample data carries a warning.

At least 12 months are needed. With less than 24 months, a warning says that yearly seasons cannot be learned well.

How it works, in short:

1. Each past month of each product is one example. The model sees the three months before it, their average, the time of year and the product.
2. Ridge regression and a random forest are compared on earlier months. The better one is used.
3. The last three months are hidden from the model and predicted. The average difference from the real sales is the **MAE** (mean absolute error). An MAE of 1.4 means the estimate is wrong by 1.4 units on average.
4. The same test is done with a simple rule: the average of the last three months. If the model is not better than this rule, the page says so.
5. The model learns from all months and predicts the next 1 to 6 months.

Each run is saved with its version, training period, MAE and date, so old predictions can be traced.

## Measured result

| Data | Months | MAE of the model | MAE of the simple rule |
|---|---|---|---|
| Sample file (invented) | 24 | about 1.4 units | about 1.8 units |
| Real VINT Wine records | not available yet | not measured | not measured |

The first row shows only that the program works. The invented data has clear seasons, so real sales will be harder to predict. Measure again with the client's records and write the result here.

## Limits to mention in a presentation

- Nine products and a few years of data are little for machine learning.
- The model does not know about price changes, promotions or festivals that move in the calendar.
- It supports a decision. It should not order stock by itself.
