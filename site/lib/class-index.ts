// The lists of the classes, in a file of its own, because the store and the templates both read it.

// Where the list of all records of a class is, and what the hall calls it.
export const CLASS_INDEX: Record<string, string> = {
  person: '/people/all/', group: '/people/groups/', place: '/land/places/', monument: '/doors/monuments/', route: '/land/routes/',
  object: '/collection/all/', holder: '/collection/holders/', state: '/time/states/', event: '/time/events/',
  work: '/library/works/', source: '/library/sources/', topic: '/stories/subjects/',
  story: '/stories/', period: '/time/', land: '/land/', door: '/doors/',
};
/** Classes whose pages another template makes: they have no list from A to Z and no record page of the common kind. */
export const OWN_PAGES = ['period', 'land', 'door', 'story'];
