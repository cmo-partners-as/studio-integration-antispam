#!/bin/sh
# The same check from anything that can make an HTTP request.
curl -s https://your-antispam.madebycmo.com/check \
  -H 'Content-Type: application/json' \
  -H 'X-Api-Key: k_live_your_key' \
  -d '{
    "submission": {
      "name": "Santos Example",
      "company": "Santos Example",
      "email": "santos.example@gmail.com",
      "phone": "639231974",
      "product": "Do you take on clients outside your local area? https://outreach4u.org/",
      "page": ""
    }
  }'
# -> {"ok":true,"verdict":"block","score":13,"reasons":[...]}
