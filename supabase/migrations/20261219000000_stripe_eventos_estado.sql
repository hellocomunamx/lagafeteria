-- Avisos de Stripe: se apartan ANTES de procesarlos y se marcan como listos al
-- final. Así dos copias simultáneas del mismo aviso no se procesan dos veces y
-- un proceso interrumpido queda a la vista para reintentarlo o conciliarlo.
-- Los avisos que ya estaban guardados se procesaron completos: quedan «listo».

alter table public.stripe_eventos
  add column if not exists estado text not null default 'listo'
    check (estado in ('procesando', 'listo', 'fallido')),
  add column if not exists intentos integer not null default 1 check (intentos >= 1),
  add column if not exists resultado text check (char_length(resultado) <= 200),
  add column if not exists error text check (char_length(error) <= 200),
  add column if not exists actualizado_en timestamptz not null default now();

-- Para el panel: los que fallaron o se quedaron a medias.
create index if not exists stripe_eventos_pendientes_idx
  on public.stripe_eventos (estado, actualizado_en)
  where estado <> 'listo';

-- Tras agregar columnas, PostgREST debe recargar su esquema.
notify pgrst, 'reload schema';
