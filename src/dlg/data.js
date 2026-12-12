// The dialogue tabs (src/data/dlg/*.json), read once at start. The same files are the authoring surface (a Sheet can export to them).
import facts from '../data/dlg/facts.json';
import acts from '../data/dlg/acts.json';
import characters from '../data/dlg/characters.json';
import factors from '../data/dlg/factors.json';
import lines from '../data/dlg/lines.json';
import events from '../data/dlg/events.json';
import filters from '../data/dlg/filters.json';
import scenarios from '../data/dlg/scenarios.json';

export const TABS = { facts, acts, characters, factors, lines, events, filters, scenarios };
