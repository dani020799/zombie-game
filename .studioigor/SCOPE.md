# Scope — the contract in numbers

What "the game is done" means for this project. The numbers are refined in phase 8.

## Reference inventory
Big game per PLAN.md: 7 regions, 7 infected types + 5 half-zombie types, region bosses, 6 endings.

## Contract
- [ ] regions: 7 pcs — count: ls src/data/regions/*.json 2>/dev/null | wc -l
- [ ] infected types: 7 pcs — count: python3 -c "import json;print(len(json.load(open('src/data/infected.json'))))" 2>/dev/null || echo 0
- [ ] half-zombie types: 5 pcs — count: python3 -c "import json;print(len(json.load(open('src/data/halfzombies.json'))))" 2>/dev/null || echo 0
- [ ] bosses (duel): 6 pcs — count: ls src/data/bosses/*.json 2>/dev/null | wc -l
- [ ] endings: 6 pcs — count: python3 -c "import json;print(len(json.load(open('src/data/endings.json'))))" 2>/dev/null || echo 0
