# GigShield Logic Reference

This document explains the current implementation logic for plans, schemes, and formulas in a reviewer-friendly way.

## 1. Plan Schemes by Area

The platform defines 3 plans for each area type: Basic, Smart, Pro.

### Area: rural
| Plan | Weekly Price (INR) | Daily Coverage (INR) | Recommended |
|---|---:|---:|---|
| Basic | 10 | 150 | No |
| Smart | 15 | 200 | Yes |
| Pro | 20 | 250 | No |

### Area: semi-rural
| Plan | Weekly Price (INR) | Daily Coverage (INR) | Recommended |
|---|---:|---:|---|
| Basic | 15 | 200 | No |
| Smart | 20 | 250 | Yes |
| Pro | 25 | 300 | No |

### Area: semi-urban
| Plan | Weekly Price (INR) | Daily Coverage (INR) | Recommended |
|---|---:|---:|---|
| Basic | 20 | 300 | No |
| Smart | 30 | 400 | Yes |
| Pro | 35 | 500 | No |

### Area: urban
| Plan | Weekly Price (INR) | Daily Coverage (INR) | Recommended |
|---|---:|---:|---|
| Basic | 30 | 400 | No |
| Smart | 40 | 600 | Yes |
| Pro | 50 | 800 | No |

Notes:
- Plan IDs are normalized as: `<areaType>-<planNameLowerCase>`.
- `coverage` and `dailyCoverage` are treated as the same value in normalized plan objects.

## 2. Area Classification Scheme

City to area mapping is done in this order:

1. Exact city list match
- Urban list: Hyderabad, Mumbai, Delhi, Bangalore/Bengaluru, Pune, etc.
- Semi-urban list: Warangal, Vijayawada, Salem, Coimbatore, etc.
- Semi-rural list: placeholder smalltown entries.

2. Keyword fallback
- Rural keywords: village, remote, gaon, gram, forest, hilly, mountain.
- Semi-rural keywords: small town, taluka, tahsil, block, mandal, subdivision.
- Semi-urban keywords: tier-2, tier 2, second tier.

3. Default fallback
- If nothing matches, area defaults to `semi-urban`.

## 3. Plan Recommendation Rule

Recommended plan by risk score:

- If riskScore < 40 -> Basic
- If 40 <= riskScore <= 70 -> Smart
- If riskScore > 70 -> Pro

This recommendation is used to mark a single plan as recommended in generated plan data.

## 4. Plan Cost Formulas

### Periodic cost helper
- weekly = weeklyPrice
- monthly = weeklyPrice x 4.33
- yearly = weeklyPrice x 52
- threeYearly = yearly x 3

### Worker value model
- monthlyCost = weeklyPrice x 4
- yearlyCost = weeklyPrice x 52
- threeYearCost = yearlyCost x 3
- potentialCoverage = dailyCoverage x 2 x 6 x 3
- valueMultiple = potentialCoverage / threeYearCost

Interpretation:
- `2` means up to 2 claimable days considered in the model.
- `6` means 6 months considered per year-equivalent block in this model context.
- `3` means 3-year horizon.

## 5. ROI Model (Investor View)

Inputs:
- workers (default 1000)
- affectedPercent (default 0.1)
- plan.price (weekly premium)
- plan.coverage or plan.dailyCoverage

Formula:
- weeklyRevenue = plan.price x workers
- monthlyRevenue = weeklyRevenue x 4
- affectedWorkers = workers x affectedPercent
- avgPayout = coverage x 2
- totalPayout = affectedWorkers x avgPayout
- profit = monthlyRevenue - totalPayout
- ROI% = (profit / monthlyRevenue) x 100

Output fields:
- revenue (monthly), payout, profit, roi (formatted string)

## 6. Risk Score Formula (Environmental and Zone Risk)

`calculateRiskScore` uses weighted capped components:

- weatherContribution = min(20, weatherSeverity x 2)
- aqiContribution = min(20, (aqi / 500) x 20)
- zoneDensityContribution = min(20, (zoneDensity / 100) x 20)
- gigActivityContribution = min(40, (gigActivity / 100) x 40)

Final risk score:
- riskScore = round(clamp(sum of all contributions, 0, 100))

## 7. Trust Score (Registration Verification Score)

Trust score is deterministic (not random) and clamped to 0..100.

### 7.1 Component max weights
- Identity: 30
- Work profile: 35
- Location: 20
- Consistency: 15

### 7.2 Identity (max 30)
- Valid full name regex: +8
- Valid Indian phone regex: +8
- Valid email regex: +8
- Adult age (>=18): +6

### 7.3 Work profile (max 35)
- Known platform (Zomato/Swiggy/Amazon/Flipkart/Zepto/Blinkit/Dunzo): +5
- Valid partnerId for selected platform regex: +15
- Experience points:
  - Less than 1 year: +3
  - 1-2 years: +6
  - 2-5 years: +8
  - 5+ years: +10
- ID proof uploaded: +5

### 7.4 Location (max 20)
- Location captured: +10
- City provided (length > 1): +5
- State provided (length > 1): +5

### 7.5 Consistency (max 15)
- Address quality:
  - length >= 12: +5
  - length >= 6: +3
  - else: +0
- Geo-match bonus (location label contains city): +5
- Verification bonus (location + id proof + valid partner ID): +5

Final trust score:
- rawScore = identity + workProfile + location + consistency
- trustScore = clamp(round(rawScore), 0, 100)

## 8. Gig Score Formula (Performance Score)

Gig score is normalized to 0..100 using a rolling window (default 7 days).

### 8.1 Targets and weights
- Active days target: 5 days, weight 40
- Hours target: 42 hours, weight 35
- Distance target: 180 km, weight 25

### 8.2 Computation
For a selected time window:
- activeDays = number of unique days with at least one session
- totalHours = sum of session duration hours
- totalDistance = sum of session distance (distance or distanceKm)

Per-component score:
- consistency = clamp((activeDays / 5) x 40, 0, 40)
- hours = clamp((totalHours / 42) x 35, 0, 35)
- distance = clamp((totalDistance / 180) x 25, 0, 25)

Final gig score:
- gigScore = round(consistency + hours + distance, 1)

Extra outputs:
- movement = distance component
- patterns = consistency component
- totals: totalHours, totalDistance, activeDays, sessionCount

### 8.3 Score history
- A 7-point trend is generated.
- Each point is itself a rolling 7-day score ending on that day.

## 9. Plan Activation and Purchase Rules

- Plan duration is fixed to 6 months.
- Once a plan is active (expiry date in future), new purchases are blocked.
- New purchase is allowed only when current plan is expired.
- Plan status values:
  - None: no plan present
  - Active: plan exists and expiry is in future
  - Expired: plan exists but expiry is in past

On successful plan selection:
- activePlan is stored with payment metadata
- planStartDate = now
- planExpiryDate = now + 6 months
- payment record is appended

## 10. Validation Schemas (Registration and Login)

Main validation rules used by forms:

- Name: 3-50 alphabetic characters and spaces.
- Phone: Indian mobile regex `^[6-9][0-9]{9}$`.
- Email: standard non-space email regex.
- DOB: valid date and age must be >= 18.
- Password: minimum 6 chars and confirmPassword must match.
- Partner ID patterns per platform:
  - Zomato: `ZMT` + 8 digits
  - Swiggy: `SWG` + 8 digits
  - Amazon: `AMZ` + 9 digits
  - Flipkart: `FLK` + 8 digits
  - Zepto: `ZPT` + 7 digits
  - Blinkit: `BLK` + 7 digits
  - Dunzo: `DNZ` + 6 digits

## 11. Reviewer Notes and Consistency Observations

- Trust score and gig score are now deterministic and reproducible.
- Gig score is bounded by design to 0..100.
- ROI model uses `monthlyRevenue = weeklyRevenue x 4`, while plan cost display uses 4.33 weeks per month.
  - This is a deliberate model/display difference in current implementation.
  - If needed, unify both to a single monthly convention for audit consistency.
- UI card may hide some fields (for example ROI display), but ROI calculations still exist in business logic.

## 12. Quick Formula Cheat Sheet

- Recommended plan by risk: `<40 Basic`, `40-70 Smart`, `>70 Pro`
- Risk score: weather(20) + aqi(20) + zoneDensity(20) + gigActivity(40)
- Trust score: identity(30) + workProfile(35) + location(20) + consistency(15)
- Gig score: consistency(40) + hours(35) + distance(25)
- ROI: `(monthlyRevenue - totalPayout) / monthlyRevenue x 100`
