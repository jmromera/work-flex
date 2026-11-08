import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { pedir } from '../../api/cliente';
import { type UsuarioSesion, useSesion } from '../../api/sesion';
import { useAvisos } from '../../componentes/avisos/Avisos';
import css from './Perfil.module.css';

interface PerfilCompleto extends UsuarioSesion {
  nif?: string | null;
  direccionFacturacion?: string | null;
}

const esquema = z.object({
  nombre: z.string().min(2, 'Escribe tu nombre'),
  telefono: z.string().max(30),
  nif: z
    .string()
    .regex(/^([0-9]{8}[A-Za-z]|[XYZxyz][0-9]{7}[A-Za-z]|)$/, 'El NIF/NIE no es válido'),
  direccionFacturacion: z.string().max(200),
});
type Datos = z.infer<typeof esquema>;

/** Perfil (pantalla 8): datos personales y de facturación (salen en las facturas), y la empresa. */
export default function Perfil() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  const qc = useQueryClient();
  const avisar = useAvisos();
  const perfil = useQuery({
    queryKey: ['mias', 'perfil'],
    queryFn: () => pedir<PerfilCompleto>('/api/v1/auth/yo'),
    enabled: !!usuario,
  });
  const guardar = useMutation({
    mutationFn: (d: Datos) =>
      pedir<PerfilCompleto>('/api/v1/auth/yo', { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: (p) => {
      qc.setQueryData(['mias', 'perfil'], p);
      avisar({ tipo: 'exito', titulo: 'Datos guardados' });
    },
    onError: (e) => avisar({ tipo: 'error', titulo: 'No se han podido guardar', texto: e.message }),
  });

  const form = useForm<Datos>({
    resolver: zodResolver(esquema),
    defaultValues: { nombre: '', telefono: '', nif: '', direccionFacturacion: '' },
  });
  const { reset } = form;
  useEffect(() => {
    if (perfil.data)
      reset({
        nombre: perfil.data.nombre,
        telefono: perfil.data.telefono ?? '',
        nif: perfil.data.nif ?? '',
        direccionFacturacion: perfil.data.direccionFacturacion ?? '',
      });
  }, [perfil.data, reset]);

  if (!usuario) return <Navigate to="/entrar?volver=/perfil" replace />;
  const errores = form.formState.errors;

  return (
    <div className={css.pagina}>
      <h1>Tu perfil</h1>
      <p className={css.email}>{usuario.email}</p>

      {perfil.data?.empresa && (
        <p className={css.empresa}>
          <Building2 size={18} aria-hidden /> Reservas con la tarifa corporativa de{' '}
          <strong>{perfil.data.empresa}</strong>
        </p>
      )}

      <form
        className={css.formulario}
        onSubmit={form.handleSubmit((d) => guardar.mutate(d))}
        noValidate
      >
        <fieldset>
          <legend>Datos personales</legend>
          <label>
            Nombre
            <input
              autoComplete="name"
              {...form.register('nombre')}
              aria-invalid={!!errores.nombre}
            />
            {errores.nombre && <span className={css.error}>{errores.nombre.message}</span>}
          </label>
          <label>
            Teléfono
            <input type="tel" autoComplete="tel" {...form.register('telefono')} />
          </label>
        </fieldset>
        <fieldset>
          <legend>Datos de facturación</legend>
          <label>
            NIF o NIE
            <input {...form.register('nif')} aria-invalid={!!errores.nif} />
            {errores.nif && <span className={css.error}>{errores.nif.message}</span>}
          </label>
          <label>
            Dirección
            <input autoComplete="street-address" {...form.register('direccionFacturacion')} />
          </label>
        </fieldset>
        <div className={css.acciones}>
          <button
            type="submit"
            className={css.guardar}
            disabled={guardar.isPending || !form.formState.isDirty}
          >
            {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <button
            type="button"
            className={css.salir}
            onClick={() => {
              salir();
              navegar('/');
            }}
          >
            Salir de la cuenta
          </button>
        </div>
      </form>
    </div>
  );
}
