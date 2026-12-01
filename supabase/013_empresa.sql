-- 1. Columnas nuevas (todas opcionales o con valor por defecto, así las cotizaciones anteriores quedan intactas)
alter table public.cotizaciones
  add column apellidos text
    check (apellidos is null or char_length(apellidos) between 2 and 100),
  add column ciudad_puerto text
    check (ciudad_puerto is null or char_length(ciudad_puerto) <= 60),
  add column cotiza_como_empresa boolean not null default false,
  add column empresa_ruc text,
  add column empresa_razon_social text,
  add column empresa_telefono text,
  add column empresa_direccion text,
  add column empresa_ubigeo text,
  add column empresa_departamento text,
  add column empresa_provincia text,
  add column empresa_distrito text;

-- 2. Regla de coherencia
alter table public.cotizaciones
  add constraint empresa_valida check (
    (
      cotiza_como_empresa
      and empresa_ruc is not null
      and empresa_ruc ~ '^(10|15|16|17|20)[0-9]{9}$'
      and empresa_razon_social is not null
      and char_length(empresa_razon_social) between 3 and 150
      and (empresa_telefono is null or empresa_telefono ~ '^[0-9]{6,12}$')
      and (empresa_direccion is null or char_length(empresa_direccion) <= 200)
      and (
        -- sin ubicacion
        (
          empresa_ubigeo is null
          and empresa_departamento is null
          and empresa_provincia is null
          and empresa_distrito is null
        )
        -- con ubicacion
        or (
          empresa_ubigeo is not null
          and empresa_ubigeo ~ '^[0-9]{6}$'
          and empresa_departamento is not null
          and char_length(empresa_departamento) between 2 and 60
          and empresa_provincia is not null
          and char_length(empresa_provincia) between 2 and 60
          and empresa_distrito is not null
          and char_length(empresa_distrito) between 2 and 60
        )
      )
    )
    or (
      not cotiza_como_empresa
      and empresa_ruc is null
      and empresa_razon_social is null
      and empresa_telefono is null
      and empresa_direccion is null
      and empresa_ubigeo is null
      and empresa_departamento is null
      and empresa_provincia is null
      and empresa_distrito is null
    )
  );

-- 3. Permisos
grant insert (
  apellidos, ciudad_puerto, cotiza_como_empresa, 
  empresa_ruc, empresa_razon_social, empresa_telefono, empresa_direccion, 
  empresa_ubigeo, empresa_departamento, empresa_provincia, empresa_distrito
) on table public.cotizaciones to anon;