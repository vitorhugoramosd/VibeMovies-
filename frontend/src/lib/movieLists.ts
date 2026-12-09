import { MovieListKind, SortOption } from '../types/api';

export interface MovieListDef {
  kind: MovieListKind;
  /** Row label (rendered uppercase). */
  label: string;
  /** Page title of the "Ver tudo" grid. */
  title: string;
  /** One plain line under the page title. */
  blurb: string;
  /** Sort used against /movies/discover when the backend has no /lists endpoint. */
  discoverSort: SortOption;
}

export const MOVIE_LISTS: MovieListDef[] = [
  {
    kind: 'trending',
    label: 'Em alta esta semana',
    title: 'Em alta esta semana',
    blurb: 'O que mais gente está vendo e comentando nos últimos dias.',
    discoverSort: 'popularity.desc'
  },
  {
    kind: 'popular',
    label: 'Populares',
    title: 'Populares',
    blurb: 'Os filmes mais procurados no TMDB agora.',
    discoverSort: 'popularity.desc'
  },
  {
    kind: 'top-rated',
    label: 'Mais bem avaliados',
    title: 'Mais bem avaliados',
    blurb: 'Notas altas, com muitos votos.',
    discoverSort: 'vote_average.desc'
  },
  {
    kind: 'now-playing',
    label: 'Nos cinemas',
    title: 'Nos cinemas',
    blurb: 'Em cartaz no Brasil.',
    discoverSort: 'primary_release_date.desc'
  },
  {
    kind: 'upcoming',
    label: 'Em breve',
    title: 'Em breve',
    blurb: 'Estreias previstas para as próximas semanas.',
    discoverSort: 'primary_release_date.desc'
  }
];

export function getListDef(kind: MovieListKind): MovieListDef {
  return MOVIE_LISTS.find((l) => l.kind === kind) ?? MOVIE_LISTS[0];
}
