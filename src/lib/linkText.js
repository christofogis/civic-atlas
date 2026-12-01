// One English and one Spanish wording for each destination that many pages link to, so the same
// place never has two names. Each is [English, Spanish]; use with tr(...LINK.home).
export const LINK = {
  home: ["Look up your address", "Busque su dirección"],
  lookupAgain: ["Look up another address", "Buscar otra dirección"],
  search: ["Search members and bills", "Buscar miembros y proyectos"],
  officials: ["Your officials", "Sus funcionarios"],
  memberVotes: ["All votes, searchable by issue", "Todos los votos, con búsqueda por tema"],
  billOfWeek: ["This week's bill", "El proyecto de la semana"],
  week: ["This week in Congress", "Esta semana en el Congreso"],
  committeeCalendar: ["Committee calendar", "Calendario de comités"],
  elections: ["Candidates who have filed with the FEC", "Candidatos inscritos ante la FEC"],
  howCalculated: ["How these are calculated", "Cómo se calculan"],
  aboutData: ["About this data", "Sobre estos datos"],
  compare: ["Compare with another member", "Comparar con otro miembro"],
  myBallot: ["Your 2028 ballot", "Su boleta de 2028"],
  measures: ["2028 ballot measures (CA)", "Medidas en la boleta 2028 (CA)"],
};
export const onTheBallotText = (year) => [`Every seat on the ${year} ballot`, `Todos los escaños en la boleta de ${year}`];
