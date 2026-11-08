import { useQuery } from '@tanstack/react-query';
import { pedir } from '../../api/cliente';
import css from './Inicio.module.css';

const PALETA = [
  'espresso',
  'cafe',
  'nogal',
  'roble',
  'caramelo',
  'crema',
  'lino',
  'salvia',
  'terracota',
];

/** Página provisional de la Fase 0: comprueba que la web habla con la API. La portada llega en la Fase 1. */
export default function Inicio() {
  const salud = useQuery({
    queryKey: ['salud'],
    queryFn: () => pedir<{ estado: string; baseDeDatos: string }>('/api/health'),
  });

  return (
    <main className={css.pagina}>
      <h1 className={css.titulo}>Tu espacio. Tu hora.</h1>
      <div className={css.paleta} aria-label="Paleta de WorkFlex">
        {PALETA.map((color) => (
          <span
            key={color}
            className={css.muestra}
            style={{ background: `var(--${color})` }}
            title={color}
          />
        ))}
      </div>
      <p className={css.estado} role="status">
        {salud.isPending && 'Conectando con la API…'}
        {salud.isError && 'La API no responde'}
        {salud.data && `API: ${salud.data.estado} · Base de datos: ${salud.data.baseDeDatos}`}
      </p>
    </main>
  );
}
