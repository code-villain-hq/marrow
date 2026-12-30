# Flight API

A small fake flight service, to stand in for a real one when building against it. Airports, airlines, times and prices are made up. It is written with Blood's `http` package and keeps nothing: the same query always gives the same answer.

## Run it

Needs Blood 0.0.28. From this folder:

```bash
blood run flight_api.main
```

It listens on 127.0.0.1:4100.

| Setting | Default | |
|---|---|---|
| `FLIGHT_API_PORT` | `4100` | port to listen on |
| `FLIGHT_API_KEY` | `demo-flight-key` | the key callers must send |

Both are environment variables. `demo-flight-key` is a made-up demo value, there so that a caller has to handle a key as with a real service. It is not a secret.

## Calls

Every request sends the header `X-Api-Key`.

```bash
# Airports whose code, city or name matches (at most 10; no q gives all)
curl -H 'X-Api-Key: demo-flight-key' 'http://127.0.0.1:4100/airports?q=ber'

# Flights of one route on one day, cheapest first
curl -H 'X-Api-Key: demo-flight-key' 'http://127.0.0.1:4100/flights?from=BER&to=LHR&date=2027-01-15'
```

| Status | When | Body |
|---|---|---|
| 200 | found, possibly none | `{"airports":[...]}` or `{"flights":[...]}` |
| 401 | the key is missing or wrong | `{"error":"missing or invalid API key"}` |
| 422 | a bad or missing parameter, an unknown airport, `from` equal to `to` | `{"error":"...","field":"from"}` (or `to`, `date`) |

A URL with a broken percent escape such as `q=%` gets a 400 from the server before it reaches the service.

`departs` and `arrives` are local times at each airport; daylight saving is ignored. Some routes have no flights on some days.

## Tests

```bash
blood test
```
