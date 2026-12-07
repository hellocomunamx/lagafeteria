-- Gafetes genéricos o sin marca: quien no pide gafetes de una empresa (un
-- evento personal, un club o grupo, uso personal o gafetes genéricos)
-- declara que no llevan nombre, logo ni datos de ninguna empresa o marca.
-- Queda aprobada al instante para no frenar la compra; a cambio, cada pedido
-- de esa cuenta pasa por revisión manual antes de producir (alerta en el
-- pedido) y la verificación se puede quitar desde el panel.

alter table public.constancias drop constraint if exists constancias_metodo_check;
alter table public.constancias
  add constraint constancias_metodo_check check (metodo in ('constancia', 'ine', 'correo', 'generico'));

-- Para qué son los gafetes genéricos.
alter table public.constancias
  add column if not exists uso text check (uso in ('evento', 'grupo', 'personal', 'generico', 'otro'));

alter table public.constancias drop constraint if exists constancias_datos_del_metodo;
alter table public.constancias
  add constraint constancias_datos_del_metodo check (
    case metodo
      when 'constancia' then ruta is not null and fecha_emision is not null
      when 'ine' then ruta is not null and negocio is not null and (prueba_ruta is not null or prueba_liga is not null)
      when 'correo' then correo is not null and negocio is not null
      when 'generico' then uso is not null
    end
  );

-- Igual que antes, salvo que la declaración de gafetes genéricos entra aprobada.
create or replace function privado.constancia_nueva()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Hermosillo')::date;
  v_usuario uuid := (select auth.uid());
begin
  new.estado := 'pendiente';
  new.motivo := null;
  new.revisada_en := null;
  new.creado_en := now();
  if v_usuario is not null then
    new.subida_por := v_usuario;
    new.correo_confirmado_en := null;
  end if;
  if new.carta_version is null then
    raise exception 'Acepta la carta de responsabilidad.' using errcode = 'P0001';
  end if;
  new.carta_aceptada_en := now();
  if new.metodo = 'constancia' then
    if new.fecha_emision > v_hoy + 1 then
      raise exception 'La fecha de emisión no puede ser futura.' using errcode = 'P0001';
    end if;
    if new.fecha_emision < (v_hoy - interval '3 months')::date then
      raise exception 'La constancia debe tener máximo 3 meses de antigüedad.' using errcode = 'P0001';
    end if;
  else
    new.fecha_emision := null;
  end if;
  if new.metodo = 'generico' then
    new.ruta := null;
    new.ruta_reverso := null;
    new.prueba_ruta := null;
    new.prueba_liga := null;
    new.correo := null;
    new.estado := 'aprobada';
    new.revisada_en := now();
  end if;
  return new;
end;
$$;
revoke all on function privado.constancia_nueva() from public;
