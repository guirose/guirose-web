-- Parte 1: la tabla
create table public.familias (
  familia        text primary key
                 check (familia ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sistema        text
                 check (sistema in ('control', 'electrico', 'alimentacion')),
  orden          smallint not null default 100,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.familias enable row level security;

create policy "Ver familias" on public.familias
  for select to anon, authenticated using (true);

revoke all on public.familias from anon, authenticated, service_role;
grant select (familia, sistema, orden) on public.familias to anon, authenticated;
grant select, insert, update on public.familias to service_role;

create trigger historial
  after insert or update or delete on public.familias
  for each row execute function public.catalogo_registrar('familia');

create trigger familias_actualizado
  before update on public.familias
  for each row execute function public.tocar_actualizado_en();

-- Parte 2: las 26 familias, con su sistema y su orden dentro del sistema
-- Hélice y flo-torq quedan sin sistema por ahora
insert into public.familias (familia, sistema, orden) values
  -- sistema de control
  ('control-remoto',       'control',      10),
  ('cable-aceleracion',    'control',      20),
  ('chapa',                'control',      30),
  ('extension',            'control',      40),
  ('base-interruptor',     'control',      50),
  ('interruptor-parada',   'control',      60),
  ('mazo',                 'control',      70),
  -- sistema eléctrico
  ('cable-bateria',        'electrico',    10),
  ('bateria',              'electrico',    20),
  ('protector-terminal',   'electrico',    30),
  ('interruptor-bateria',  'electrico',    40),
  ('bornes',               'electrico',    50),
  ('tacometro',            'electrico',    60),
  ('bisel',                'electrico',    70),
  ('caja-empalmes',        'electrico',    80),
  ('sensor-presion',       'electrico',    90),
  -- sistema de alimentación
  ('manguera-combustible', 'alimentacion', 10),
  ('filtro',               'alimentacion', 20),
  ('manguera-corrugada',   'alimentacion', 30),
  ('tanque',               'alimentacion', 40),
  ('abrazadera',           'alimentacion', 50),
  -- sin sistema
  ('helice',               null,           10),
  ('flo-torq',             null,           20),
  ('barra-union',          null,           30),
  ('manual',               null,           40),
  ('pernos',               null,           50);

-- Parte 3: un accesorio solo puede tener una familia que exista
alter table public.accesorios
  add constraint accesorios_familia_fkey
  foreign key (familia) references public.familias (familia)
  on update cascade on delete restrict;