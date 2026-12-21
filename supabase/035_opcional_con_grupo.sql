alter table public.modelo_accesorios
  drop constraint if exists modelo_accesorios_check;

alter table public.modelo_accesorios
  drop constraint if exists modelo_accesorios_grupo_segun_categoria;

alter table public.modelo_accesorios
  add constraint modelo_accesorios_grupo_segun_categoria
  check (
    case categoria
      when 'medida'   then grupo is not null
      when 'opcional' then true
      else grupo is null
    end
  );

comment on constraint modelo_accesorios_grupo_segun_categoria
  on public.modelo_accesorios is 
  'medida exige grupo; opcional puede llevarlo (elige una opción si lo agrega); incluido y obligatorio no lo llevan.';