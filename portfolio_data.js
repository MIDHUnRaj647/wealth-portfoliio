/**
 * MI-AS Wealth - Local Portfolio Data File
 * Auto-saved: 2026-12-18T08:04:06.871Z
 */

const PORTFOLIO_DATA = {
  "fd": 50000,
  "fds": [
    {
      "bank": "Society",
      "amount": 50000,
      "dueDate": "2027-02-02",
      "lastAlertSent": "2026-10-24T16:26:31.312Z"
    }
  ],
  "lic": [
    {
      "name": "Lic Murali",
      "dueDate": "2027-01-07",
      "premium": 2895,
      "policyNo": "317578046",
      "frequency": "monthly",
      "totalPaid": 64600,
      "sumAssured": 500000,
      "lastAlertSent": "2026-10-24T16:44:41.596Z"
    },
    {
      "name": "Lic Devi",
      "dueDate": "2027-01-31",
      "premium": 5269,
      "policyNo": "317235295",
      "frequency": "quarterly",
      "totalPaid": 64054,
      "sumAssured": 300000,
      "lastAlertSent": "2026-10-24T16:46:44.349Z"
    }
  ],
  "rds": [
    {
      "bank": "Green Power RD",
      "balance": 14000,
      "dueDate": "2026-12-31",
      "lastAlertSent": null,
      "monthlyAmount": 1000
    },
    {
      "bank": "RD PO Nikhilesh",
      "balance": 8500,
      "dueDate": "2027-01-01",
      "lastAlertSent": null,
      "monthlyAmount": 500
    },
    {
      "bank": "RD Vasantha",
      "balance": 5000,
      "dueDate": "2026-12-31",
      "lastAlertSent": null,
      "monthlyAmount": 500
    }
  ],
  "stocks": [
    {
      "qty": 12,
      "name": "JPL",
      "price": 1119,
      "sipDate": "",
      "sipAmount": 0,
      "currentPrice": 1364.7,
      "sipFrequency": "none",
      "lastSipAlertSent": null
    },
    {
      "qty": 40,
      "name": "TATAGOLD",
      "price": 12.1,
      "sipDate": "2026-12-25",
      "sipAmount": 250,
      "currentPrice": 12.07,
      "sipFrequency": "weekly",
      "lastSipAlertSent": null
    }
  ],
  "savings": 0,
  "goldGrams": 0,
  "goldPurity": "22K",
  "mutualFunds": [
    {
      "code": "130498",
      "name": "HDFC Large & Mid Cap Fund - Direct Plan - Growth Option",
      "units": 96.087,
      "sipDate": "2027-01-11",
      "latestNav": 379.002,
      "sipAmount": 5000,
      "sipFrequency": "monthly",
      "investedAmount": 34998,
      "lastSipAlertSent": "2026-12-18T04:46:02.377Z"
    },
    {
      "code": "118778",
      "name": "Nippon India Small Cap Fund - Direct Plan - Growth Option",
      "units": 12.137,
      "sipDate": "2027-01-06",
      "latestNav": 206.4556,
      "sipAmount": 500,
      "sipFrequency": "monthly",
      "investedAmount": 2500,
      "lastSipAlertSent": "2026-12-18T04:46:02.379Z"
    },
    {
      "code": "120505",
      "name": "Axis Midcap Fund - Direct Plan - Growth Option",
      "units": 35.058,
      "sipDate": "2027-01-04",
      "latestNav": 149.81,
      "sipAmount": 1000,
      "sipFrequency": "monthly",
      "investedAmount": 5000,
      "lastSipAlertSent": "2026-12-18T04:46:02.380Z"
    },
    {
      "code": "101762",
      "name": "HDFC Flexi Cap Fund - Regular Plan - Growth Option",
      "units": 1.521,
      "sipDate": "2026-12-28",
      "latestNav": 2234.806,
      "sipAmount": 50,
      "sipFrequency": "daily",
      "investedAmount": 3150,
      "lastSipAlertSent": "2026-12-18T04:46:02.381Z"
    },
    {
      "code": "122639",
      "name": "Parag Parikh Flexi Cap Fund - Direct Plan - Growth",
      "units": 224.013,
      "sipDate": "",
      "latestNav": 96.4442,
      "sipAmount": 0,
      "sipFrequency": "none",
      "investedAmount": 19999,
      "lastSipAlertSent": null
    },
    {
      "code": "147946",
      "name": "BANDHAN Small Cap Fund - Direct Plan - Growth",
      "units": 555.404,
      "sipDate": "",
      "latestNav": 56.701,
      "sipAmount": 0,
      "sipFrequency": "none",
      "investedAmount": 29999,
      "lastSipAlertSent": null
    }
  ]
};

if (typeof window !== 'undefined') {
  window.PORTFOLIO_DATA = PORTFOLIO_DATA;
}
