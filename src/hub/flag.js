// The square hub (docs/square-hub-brief_2026-12-01.md): v3's hands-on experiments brought by people in and around the square.
// Behind ?hub=1 while it grows slice by slice (the preview turns it on; the old routes run with it off and stay as they were).
export const hubMode = () => new URLSearchParams(location.search).get('hub') === '1';
