# LFOB 3D en direct

Vue 3D de l'aéroport de Beauvais-Tillé avec le trafic ADS-B en temps réel.

- `docs/index.html` : la page (three.js)
- `docs/_worker.js` : le relais Cloudflare qui lit l’ADS-B et le METAR
- `wrangler.toml` : la configuration du déploiement

Démo avec trafic simulé : ajouter `?demo` à l'adresse.

Source principale : FlyItalyADSB, avec la clé dans le secret Cloudflare `FLYITALY_KEY` (jamais dans ce dépôt).

Autres sources : adsb.lol et adsb.fi (usage personnel, non commercial), IGN, © contributeurs OpenStreetMap, aviationweather.gov, adsbdb.com. Ne pas utiliser pour la navigation ni pour l'exploitation.
