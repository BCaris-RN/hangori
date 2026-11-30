# Requirements Document

## Introduction

Receipt-capture adds real receipt scanning to the Feed screen, above the existing sample receipts. The user photographs or picks a receipt image, Hangori reads it on the device, shows the place, date and time, and total, and submits the result to the existing meal rules and ledger. The sample receipts stay unchanged so judges can try every rule without a real receipt. Scanning replaces the "Camera scanning is not wired in this build" note.

Scope limits: the files `src/domain/meals/evaluate.ts`, `src/domain/meals/ledger.ts`, `src/contracts/`, and `tests/acceptance/` are not modified. The only new package is `tesseract.js`, which `docs/speed.yml` already approves.

## Glossary

- **Feed_Screen**: The screen in `src/features/feed/` where the user feeds the companion.
- **Scan_Control**: The "Scan a receipt" control on the Feed_Screen, an `<input type="file" accept="image/*" capture="environment">`.
- **ReceiptExtractor**: The interface that turns a receipt source into an extraction result (merchant name, purchase time, total in cents, receipt ID, merchant category, confidence).
- **SampleExtractor**: The ReceiptExtractor adapter that wraps the existing sample receipts.
- **TesseractExtractor**: The ReceiptExtractor adapter that reads an image with tesseract.js on the device.
- **Deskew**: Rotating a tilted receipt image upright before text recognition.
- **OCR_Assets**: The tesseract.js worker script, core files, and English language data.
- **Asset_Cache**: The runtime service-worker cache that holds the OCR_Assets with a cache-first strategy.
- **Precache**: The service-worker list of files stored at install time.
- **Read_Summary**: The read-only display of the place, date and time, and total that the TesseractExtractor read.
- **Meal_Evaluator**: The existing `evaluateMeal` function.
- **Ledger**: The existing meal ledger.
- **Read_Timeout**: 15 seconds, measured from the start of text recognition.
- **Golden_Set**: The 20 synthetic receipt images in `spikes/receipts/output/`.
- **Min_Confidence**: The `minExtractionConfidence` setting (default 0.8).

## Requirements

### Requirement 1: Start a scan

**User Story:** As a diner, I want to scan my receipt with my phone camera or a saved photo, so that my companion can eat a real meal.

#### Acceptance Criteria

1. THE Feed_Screen SHALL show the Scan_Control above the sample receipts.
2. WHEN the user activates the Scan_Control, THE Feed_Screen SHALL open the device camera or photo picker.
3. THE Feed_Screen SHALL show the sample receipts with the same content and behavior as before this feature.
4. THE Feed_Screen SHALL remove the "Camera scanning is not wired in this build" note.
5. WHEN the user selects an image, THE Feed_Screen SHALL show a progress indicator until the read finishes, fails, or times out.

### Requirement 2: Extractor interface

**User Story:** As a developer, I want one extractor interface with two adapters, so that samples and real scans share the same path to the meal rules.

#### Acceptance Criteria

1. THE ReceiptExtractor SHALL return an extraction result in the shape that the Meal_Evaluator accepts.
2. THE SampleExtractor SHALL return the same extraction results that the sample receipts produce before this feature.
3. THE TesseractExtractor SHALL implement the ReceiptExtractor interface.
4. THE Feed_Screen SHALL submit every extraction result, from either adapter, to the Meal_Evaluator and the Ledger.

### Requirement 3: Read a receipt image

**User Story:** As a diner, I want Hangori to read my receipt accurately, even if the photo is tilted, so that I do not have to type anything.

#### Acceptance Criteria

1. WHEN the TesseractExtractor receives an image, THE TesseractExtractor SHALL read the merchant name, purchase date and time, total in cents, and receipt ID when present.
2. WHEN the image is tilted, THE TesseractExtractor SHALL apply Deskew before text recognition.
3. THE TesseractExtractor SHALL reuse the reading approach in `spikes/receipts/`.
4. WHEN the Golden_Set is run through the TesseractExtractor, THE TesseractExtractor SHALL read at least 17 of the 20 receipts with the merchant name, purchase time, and total all matching the expected values.
5. WHEN the Golden_Set is run through the TesseractExtractor, THE TesseractExtractor SHALL apply Deskew to the tilted receipt R014 and THE Golden_Set scoring SHALL count R014 like any other receipt toward the 17-of-20 bar in criterion 4.
6. THE TesseractExtractor SHALL set a confidence value on every extraction result.

### Requirement 4: Show what was read

**User Story:** As a diner, I want to see what Hangori read, so that I can tell whether it got my receipt right.

#### Acceptance Criteria

1. WHEN a read finishes with confidence at or above Min_Confidence, THE Feed_Screen SHALL show the Read_Summary with the place, date and time, and total.
2. THE Read_Summary SHALL contain no editable fields.
3. WHEN a read finishes with confidence at or above Min_Confidence, THE Feed_Screen SHALL submit the result to the Meal_Evaluator.
4. WHEN the Meal_Evaluator returns a rejection or review outcome, THE Feed_Screen SHALL show the plain-words reason that the Meal_Evaluator provides.
5. WHEN the Read_Summary is shown, THE Feed_Screen SHALL offer a retake control that opens the Scan_Control again.

### Requirement 5: Low-confidence reads

**User Story:** As a diner, I want a clear message when my photo cannot be read, so that I know to retake it.

#### Acceptance Criteria

1. IF a read finishes with confidence below Min_Confidence, THEN THE Feed_Screen SHALL show the message "Hangori couldn't read this one" and a retake button.
2. IF a read finishes with confidence below Min_Confidence, THEN THE Feed_Screen SHALL leave the Ledger, the companion XP, and the savings total unchanged.
3. IF the merchant name or total is missing from a read, THEN THE TesseractExtractor SHALL report confidence below Min_Confidence.

### Requirement 6: Timeout and errors

**User Story:** As a diner, I want to know when scanning fails, so that I can try again.

#### Acceptance Criteria

1. IF text recognition runs longer than the Read_Timeout, THEN THE Feed_Screen SHALL stop the read and show a visible timeout message with a retry button.
2. IF the selected file cannot be decoded as an image, THEN THE Feed_Screen SHALL show a visible error message with a retry button.
3. IF the OCR_Assets fail to load, THEN THE Feed_Screen SHALL show a visible error message with a retry button.
4. IF a read times out or errors, THEN THE Feed_Screen SHALL leave the Ledger, the companion XP, and the savings total unchanged.
5. WHEN the user activates a retry button, THE Feed_Screen SHALL return to the state where the Scan_Control is available.

### Requirement 7: Same-origin OCR assets and offline use

**User Story:** As a diner, I want scanning to work offline after the first scan, so that I can scan without a connection.

#### Acceptance Criteria

1. THE App SHALL serve the OCR_Assets from the app's own origin.
2. THE App SHALL make no request to a CDN or any other third-party origin when scanning.
3. THE Asset_Cache SHALL store each OCR_Asset on first fetch and answer later requests for the same OCR_Asset from the cache first.
4. THE App SHALL exclude the OCR_Assets from the Precache.
5. WHILE the device is offline and the OCR_Assets are in the Asset_Cache, THE TesseractExtractor SHALL read receipt images.

### Requirement 8: Image privacy

**User Story:** As a diner, I want my receipt photo to stay private, so that nothing about it lingers on my device or leaves it.

#### Acceptance Criteria

1. WHEN a read finishes, fails, or times out, THE Feed_Screen SHALL discard the image data and release any object URL created for it.
2. THE App SHALL persist no image data to IndexedDB, Cache Storage, or local storage.
3. THE App SHALL send no image data off the device.
4. THE App SHALL persist only the extraction fields that the Ledger already records.

### Requirement 9: Product rules and boundaries

**User Story:** As the product owner, I want scanning to follow the meal rules exactly, so that scanning cannot be used to game XP.

#### Acceptance Criteria

1. WHEN a scanned receipt is submitted, THE Meal_Evaluator SHALL apply the same rule order and outcomes that it applies to a sample receipt.
2. WHEN the same receipt is scanned twice, THE Meal_Evaluator SHALL reject the second scan as a duplicate.
3. WHEN a scanned receipt is submitted, THE App SHALL award XP that does not depend on the total, the item count, or the confidence value.
4. THE App SHALL show no third-party brand names or logos in the scan interface.
5. THE App SHALL leave `src/domain/meals/evaluate.ts`, `src/domain/meals/ledger.ts`, `src/contracts/`, and `tests/acceptance/` unchanged.
6. THE App SHALL add `tesseract.js` as its only new package.

### Requirement 10: Verification and documentation

**User Story:** As a reviewer, I want automated checks and updated docs, so that I can trust the scanning path.

#### Acceptance Criteria

1. THE test suite SHALL include a golden test that runs the Golden_Set through the TesseractExtractor and asserts at least 17 of 20 receipts have every field correct.
2. THE e2e suite SHALL include a Playwright test that uploads one Golden_Set image through the Scan_Control and verifies that the Feed_Screen shows a counted meal.
3. THE README SHALL list receipt scanning in the real-versus-mocked table and describe scanning in the demo path.
4. IF the golden test reads fewer than 17 of 20 receipts correctly after 3 tries, THEN THE App SHALL show the Scan_Control only when the Settings toggle labeled "Experimental: scan a real receipt" is on, and the failure SHALL be reported with the golden test result.
5. WHEN the Settings toggle is off, THE Feed_Screen SHALL hide the Scan_Control and show only the sample receipts.
