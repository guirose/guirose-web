-- 1. En la web, en el PDF y en Kommo.
update public.ajustes
   set valor = 'false'::jsonb, actualizado_en = now()
 where clave = 'precios_de_prueba';

-- 2. Los que siguen con precio de prueba, para cambiarlos después.
select coalesce(m.codigo, a.nombre, a.descripcion) as producto,
       coalesce(m.erp_id, a.erp_id) as codigo_erp,
       p.precio
  from public.precios p
  left join public.modelos m on m.id = p.modelo_id
  left join public.accesorios a on a.id = p.accesorio_id
 where p.origen = 'prueba'
 order by 1;