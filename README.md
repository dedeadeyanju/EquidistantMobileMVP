# EquidistantXY
### Find the fairest meeting point.

**Two locations. One fair midpoint.**

EquidistantXY is a location-based meeting point discovery tool that helps two people find a convenient place to meet, taking into account their respective locations and public transport journeys.

Instead of defaulting to a geographical midpoint, EquidistantXY considers how accessible a potential meeting point is to both people, helping make the journey to meeting up more balanced.

Explore the live demo – https://ripe-orlando-andy-ladies.trycloudflare.com/


---


## The problem

Meeting someone across a city often involves an unequal compromise. One person might spend significantly more time travelling than the other, even when a location appears geographically central.

A geographical midpoint doesn't necessarily translate to an equitable journey, particularly in cities with complex public transport networks.

EquidistantXY explores a better approach: finding meeting places that balance travel convenience between two people.


## The solution

EquidistantXY allows two people to enter their respective locations and discover recommended meeting places based on their public transport accessibility.

The experience is designed to make finding a fair meeting point straightforward, visual and intuitive.


## How it works

1. **Enter two locations:** Provide your location and the other person's location.
2. **Find a fair place:** EquidistantXY processes the locations and evaluates potential meeting points.
3. **Explore recommendations:** Browse suggested venues and compare their accessibility.
4. **Navigate to your venue:** Open a selected venue in Google Maps for directions and further sharing.


## Product features

- **Two-location input:** Search and compare two starting locations.
- **Location discovery:** Resolve user-entered locations into geographical coordinates.
- **Public transport integration:** Incorporate London public transport data into meeting point discovery.
- **Venue recommendations:** Surface potential meeting places around the calculated meeting area.
- **Recent searches:** Revisit previous meeting point searches.
- **External navigation:** Open recommended venues directly in Google Maps.


## Technology and integrations

| Technology | Purpose |
|---|---|
| TypeScript | Application logic and type safety |
| CSS | Interface styling |
| Vite | Development and build tooling |
| TfL Unified API | London public transport data |
| Google Maps Platform | Geocoding and Places data |


## Design approach

The product was designed around three principles:

**1. Fairness over geographical distance**

The closest geographical midpoint isn't necessarily the fairest meeting point. The experience prioritises journey accessibility rather than relying exclusively on straight-line distance.

**2. Simplicity over complexity**

Finding a meeting place should not require users to understand transport networks or perform manual calculations. The interface keeps the process focused on two locations and actionable recommendations.

**3. Decisions through useful information**

Recommendations should help users make a decision, not simply present a list of places. Journey accessibility and venue information are important parts of that decision.


## Project scope and status

EquidistantXY was developed as an MVP for the Palantir Product Design Show & Tell Challenge.

The challenge involved taking a product concept from design through implementation within a constrained timeframe.

The current implementation demonstrates the core discovery experience, including location input, public transport data integration and venue recommendations.

There are opportunities for further development, including:

- Refining the meeting point algorithm to achieve more balanced journey times.
- Introducing additional interactive states to improve discoverability.
- Enabling users to share venue recommendations directly with the other participant.
- Expanding recommendation criteria and personalisation.

These are potential next steps rather than claims about functionality currently implemented.


## Future direction

The longer-term ambition for EquidistantXY is to make meeting planning more equitable by helping people find places that work for everyone involved, regardless of where they are starting from.



## Author

**Dede Adeyanju**

Product Designer | Design Engineer


