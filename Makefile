.PHONY: broken fixed test mutate hidden scoreboard relay ui

broken:
	bun scripts/profile.ts broken

fixed:
	bun scripts/profile.ts fixed

test:
	bun scripts/gate.ts

mutate:
	bun scripts/evidence.ts mutate

hidden:
	bun scripts/evidence.ts hidden

scoreboard:
	bun scripts/gate.ts
	bun scripts/evidence.ts positive
	bun scripts/evidence.ts mutate
	bun scripts/evidence.ts hidden
	bun scripts/scoreboard.ts

relay:
	bun src/relay-server.ts

ui:
	bun ui/server.ts
