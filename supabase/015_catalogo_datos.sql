-- se puede ejecutar más de una vez ya que no se duplica lo que ya existe

-- 1. Motores base (11)
insert into public.motores
  (tipo, hp, linea, descripcion, datos_tipo, cilindros, valvulas, cilindrada,
  rango_rpm, relacion, aceite, orden)
values
  ('2-tiempos', 15, 'TwoStroke', 'Motor de 2 tiempos liviano, pensado para el trabajo diario en río o mar. Su sistema carburado responde rápido y no depende de electrónica complicada, por lo que es fácil de reparar en zonas alejadas. Buen equilibrio entre peso y potencia para pesca y transporte.',
   '2T / carburado', '2 en línea', null, '262 cc', '5,000 - 6,000 rpm', '2.00:1', null, 10),
  ('2-tiempos', 25, 'SeaPro', 'Motor de 2 tiempos de diseño sencillo, con buena fuerza de empuje y rendimiento de combustible. Su tecnología convencional, probada en el trabajo, facilita el uso y el mantenimiento: una buena opción si navegas lejos de la ciudad.',
   '2T / carburado', '2 en línea', null, '430 cc', '5,000 - 5,850 rpm', '1.92:1', null, 20),
  ('2-tiempos', 40, 'TwoStroke', 'Motor de 2 tiempos con tres carburadores, que le dan una respuesta firme para trabajar contra la corriente y avanzar con buena velocidad en mar abierto. Mantiene una buena relación peso/potencia y es fácil de montar, desmontar y reparar.',
   '2T / carburado', '3 en línea', null, '697 cc', '5,000 - 5,700 rpm', '1.85:1', null, 30),
  ('4-tiempos', 15, 'SeaPro', 'Motor de 4 tiempos calibrado para el trabajo comercial. Sus 333 cc de cilindrada dan buen torque a bajas revoluciones para mover carga sin exigirlo. Es liviano y fácil de instalar, con manubrio ergonómico y cambio en el timón para jornadas largas.',
   '4T / carburado', '2 en línea', null, '333 cc', '4,500 - 5,500 rpm', '2.15:1', '1,0 L', 10),
  ('4-tiempos', 25, 'SeaPro', 'Motor comercial compacto de 4 tiempos para trabajar todos los días. Su relación de transmisión 2.17:1 mejora la tracción y la respuesta con carga, y su construcción resiste la corrosión del agua salada con poco mantenimiento.',
   '4T / inyección / SOHC', '3 en línea', '6', '500 cc', '5,400 - 5,800 rpm', '2.17:1', '1,4 L', 20),
  ('4-tiempos', 60, 'SeaPro', 'Motor de 4 cilindros y 995 cc sobre una plataforma comercial pensada para durar en uso continuo. Su caja Command Thrust mueve hélices de mayor diámetro y ayuda a levantar embarcaciones pesadas, con un peso desde 118 kg.',
   '4T / inyección / SOHC', '4 en línea', '8', '995 cc', '4,500 - 5,500 rpm', '2.33:1', '3,0 L', 30),
  ('4-tiempos', 75, 'SeaPro', 'Motor de 2.1 litros, compacto y liviano, con buen torque desde bajas revoluciones y mejor planeo con carga. Su caja Command Thrust admite hélices de mayor diámetro para el trabajo pesado, y su diseño mejora la distribución del peso y la maniobrabilidad.',
   '4T / inyección / SOHC', '4 en línea', '8', '2,100 cc', '5,000 - 5,500 rpm', '2.38:1', '5,2 L', 40),
  ('4-tiempos', 90, 'SeaPro', 'Motor de 4 tiempos de 2.1 litros y 4 cilindros, con inyección electrónica. Su caja Command Thrust mueve hélices de mayor diámetro para trabajar con carga, y se ubica entre el 75 y el 115 HP para quien necesita un punto intermedio.',
   '4T / inyección', '4 en línea', null, '2,100 cc', 'Por confirmar', '2.38:1', '5,2 L', 50),
  ('4-tiempos', 115, 'SeaPro', 'Motor de 2.1 litros, compacto y liviano, con buen torque desde bajas revoluciones y mejor planeo con carga. Su caja Command Thrust admite hélices de mayor diámetro para el trabajo pesado, y su diseño mejora la distribución del peso y la maniobrabilidad.',
   '4T / inyección / SOHC', '4 en línea', '8', '2,100 cc', '5,000 - 5,500 rpm', '2.38:1', '5,2 L', 60),
  ('4-tiempos', 150, 'SeaPro', 'Motor de 3.0 litros con caja de engranajes comercial reforzada, pensado para jornadas largas y trabajo pesado. Su alternador de 60 A mantiene estable la carga eléctrica, y su peso en seco desde 206 kg ayuda a repartir mejor la carga en popa.',
   '4T / inyección / SOHC', '4 en línea', '8', '3,000 cc', '4,800 - 5,300 rpm', '2.08:1', '6,0 L', 70),
  ('4-tiempos', 200, 'SeaPro', 'Motor V6 de 3.4 litros con calibración comercial, que entrega torque desde bajas revoluciones para empujar con fuerza en jornadas continuas. Incluye transmisión Heavy Duty y tecnología SmartCraft, con control adaptativo de revoluciones.',
   '4T / inyección / SOHC', '6 en V', '24', '3,400 cc', '4,600 - 5,400 rpm', '1.85:1', '6,6 L', 80)
on conflict do nothing;

-- 2. Modelos (29). El código lo arma la base sola
-- Columnas: tipo, hp, linea (para encontrar el motor), arranque, cola, mando,
-- elevación, erp_id, peso, peso por confirmar, ofrecido, orden
insert into public.modelos
  (motor_id, arranque, cola, mando, elevacion, erp_id, peso_kg,
   peso_por_confirmar, ofrecido, orden, origen)
select mo.id, v.arranque, v.cola, v.mando, v.elevacion, v.erp_id, v.peso,
       v.por_confirmar, v.ofrecido, v.orden, 'csv'
from (values
  ('2-tiempos', 15, 'TwoStroke', 'M', 15, 'popero', 'manual', null, 35, false, false, 10),
  ('2-tiempos', 15, 'TwoStroke', 'M', 20, 'popero', 'manual', null, 35, false, false, 20),
  ('2-tiempos', 15, 'TwoStroke', 'M', 25, 'popero', 'manual', null, 38, false, true, 30),
  ('2-tiempos', 25, 'SeaPro', 'M', 15, 'popero', 'manual', null, 48, false, false, 10),
  ('2-tiempos', 25, 'SeaPro', 'M', 20, 'popero', 'manual', '1025217FL', 48, false, true, 20),
  ('2-tiempos', 40, 'TwoStroke', 'M', 15, 'popero', 'manual', null, 75, false, false, 10),
  ('2-tiempos', 40, 'TwoStroke', 'M', 20, 'popero', 'manual', null, 75, false, false, 20),
  ('2-tiempos', 40, 'TwoStroke', 'M', 25, 'popero', 'manual', '1040223EL', 75, false, true, 30),
  ('4-tiempos', 15, 'SeaPro', 'M', 15, 'popero', 'manual', null, 46.7, false, false, 10),
  ('4-tiempos', 15, 'SeaPro', 'M', 20, 'popero', 'manual', '1A15217BK', 48.5, false, true, 20),
  ('4-tiempos', 25, 'SeaPro', 'M', 15, 'popero', 'manual', null, 59.9, false, false, 10),
  ('4-tiempos', 25, 'SeaPro', 'M', 20, 'popero', 'manual', '1A25217BK', 67, true, false, 20),
  ('4-tiempos', 25, 'SeaPro', 'M', 25, 'popero', 'manual', null, 60.3, false, true, 30),
  ('4-tiempos', 60, 'SeaPro', 'E', 20, 'remoto', 'electrica', '1F604571Z', 122, true, false, 10),
  ('4-tiempos', 60, 'SeaPro', 'E', 25, 'remoto', 'electrica', '1F604671Z', 122, true, true, 20),
  ('4-tiempos', 60, 'SeaPro', 'E', 25, 'popero', 'electrica', '1F6046TEZ', 124, true, true, 30),
  ('4-tiempos', 60, 'SeaPro', 'E', 20, 'popero', 'gas', '1F6035TEZ', 118, false, false, 40),
  ('4-tiempos', 75, 'SeaPro', 'E', 20, 'remoto', 'electrica', '1F764571D', 165, true, true, 10),
  ('4-tiempos', 75, 'SeaPro', 'E', 20, 'popero', 'electrica', '1F7645TED', 167, true, true, 20),
  ('4-tiempos', 90, 'SeaPro', 'E', 25, 'remoto', 'electrica', '1F914671D', 173, true, true, 10),
  ('4-tiempos', 90, 'SeaPro', 'E', 25, 'popero', 'electrica', '1F9146TED', 175, true, true, 20),
  ('4-tiempos', 115, 'SeaPro', 'E', 20, 'remoto', 'electrica', '1116F571D', 165, false, false, 10),
  ('4-tiempos', 115, 'SeaPro', 'E', 25, 'remoto', 'electrica', '1116F671D', 173, true, true, 20),
  ('4-tiempos', 115, 'SeaPro', 'E', 20, 'popero', 'electrica', '1116F5TED', 167, true, false, 30),
  ('4-tiempos', 115, 'SeaPro', 'E', 25, 'popero', 'electrica', '1116F6TED', 175, true, true, 40),
  ('4-tiempos', 150, 'SeaPro', 'E', 20, 'remoto', 'electrica', null, 213, false, false, 10),
  ('4-tiempos', 150, 'SeaPro', 'E', 25, 'remoto', 'electrica', '1151F27ED', 210, true, true, 20),
  ('4-tiempos', 150, 'SeaPro', 'E', 25, 'popero', 'electrica', null, 213, false, true, 30),
  ('4-tiempos', 200, 'SeaPro', 'E', 25, 'remoto', 'electrica', '12000023A', 220, false, true, 10)
) as v (tipo, hp, linea, arranque, cola, mando, elevacion, erp_id, peso,
        por_confirmar, ofrecido, orden)
join public.motores mo on mo.tipo = v.tipo and mo.hp = v.hp and mo.linea = v.linea
on conflict do nothing;

-- 3. Usos de cada modelo (excel: SI = recomendado, TAL VEZ = posible, NO = sin fila)
insert into public.modelo_usos (modelo_id, uso_id, nivel)
select m.id, u.id, v.nivel
from (values
  ('2-tiempos', '15MXLH', 'pesca-artesanal', 'recomendado'),
  ('2-tiempos', '15MXLH', 'recreativo', 'posible'),
  ('2-tiempos', '15MXLH', 'turismo', 'posible'),
  ('2-tiempos', '25MLH', 'pesca-artesanal', 'recomendado'),
  ('2-tiempos', '25MLH', 'recreativo', 'recomendado'),
  ('2-tiempos', '25MLH', 'transporte-fluvial', 'recomendado'),
  ('2-tiempos', '25MLH', 'turismo', 'recomendado'),
  ('2-tiempos', '40MXLH', 'pesca-artesanal', 'recomendado'),
  ('2-tiempos', '40MXLH', 'recreativo', 'posible'),
  ('2-tiempos', '40MXLH', 'turismo', 'posible'),
  ('4-tiempos', '15MLH', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '15MLH', 'recreativo', 'recomendado'),
  ('4-tiempos', '15MLH', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '15MLH', 'turismo', 'posible'),
  ('4-tiempos', '25MLH', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '25MLH', 'recreativo', 'recomendado'),
  ('4-tiempos', '25MLH', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '25MLH', 'turismo', 'recomendado'),
  ('4-tiempos', '60ELPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '60ELPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '60ELPT', 'turismo', 'posible'),
  ('4-tiempos', '60EXLPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '60EXLPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '60EXLPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '60EXLPT', 'turismo', 'recomendado'),
  ('4-tiempos', '60EXLHPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '60EXLHPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '60EXLHPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '60EXLHPT', 'turismo', 'recomendado'),
  ('4-tiempos', '60ELHGA', 'recreativo', 'posible'),
  ('4-tiempos', '60ELHGA', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '60ELHGA', 'turismo', 'posible'),
  ('4-tiempos', '75ELPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '75ELPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '75ELPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '75ELPT', 'turismo', 'recomendado'),
  ('4-tiempos', '75ELHPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '75ELHPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '75ELHPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '75ELHPT', 'turismo', 'recomendado'),
  ('4-tiempos', '90EXLPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '90EXLPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '90EXLPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '90EXLPT', 'turismo', 'recomendado'),
  ('4-tiempos', '90EXLHPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '90EXLHPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '90EXLHPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '90EXLHPT', 'turismo', 'recomendado'),
  ('4-tiempos', '115ELPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '115ELPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '115ELPT', 'turismo', 'posible'),
  ('4-tiempos', '115EXLPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '115EXLPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '115EXLPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '115EXLPT', 'turismo', 'recomendado'),
  ('4-tiempos', '115ELHPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '115ELHPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '115ELHPT', 'turismo', 'posible'),
  ('4-tiempos', '115EXLHPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '115EXLHPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '115EXLHPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '115EXLHPT', 'turismo', 'recomendado'),
  ('4-tiempos', '150EXLPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '150EXLPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '150EXLPT', 'transporte-fluvial', 'posible'),
  ('4-tiempos', '150EXLPT', 'turismo', 'recomendado'),
  ('4-tiempos', '200EXLPT', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '200EXLPT', 'recreativo', 'recomendado'),
  ('4-tiempos', '200EXLPT', 'transporte-fluvial', 'recomendado'),
  ('4-tiempos', '200EXLPT', 'turismo', 'recomendado'),
  ('4-tiempos', '25MXLH', 'pesca-artesanal', 'recomendado'),
  ('4-tiempos', '150EXLHPT', 'pesca-artesanal', 'recomendado')
) as v (tipo, codigo, uso, nivel)
join public.motores mo on mo.tipo = v.tipo
join public.modelos m on m.motor_id = mo.id and m.codigo = v.codigo
join public.usos u on u.slug = v.uso
on conflict do nothing;

-- 4. Comprobacion para que los codigos armados en la base sean iguales al de las fichas
do $$
declare
  v_faltan text;
  v_sobran text;
begin
  with esperados (tipo, codigo) as (values
    ('2-tiempos','15MH'), ('2-tiempos','15MLH'), ('2-tiempos','15MXLH'), ('2-tiempos','25MH'), ('2-tiempos','25MLH'), ('2-tiempos','40MH'), ('2-tiempos','40MLH'), ('2-tiempos','40MXLH'), ('4-tiempos','15MH'), ('4-tiempos','15MLH'), ('4-tiempos','25MH'), ('4-tiempos','25MLH'), ('4-tiempos','25MXLH'), ('4-tiempos','60ELPT'), ('4-tiempos','60EXLPT'), ('4-tiempos','60EXLHPT'), ('4-tiempos','60ELHGA'), ('4-tiempos','75ELPT'), ('4-tiempos','75ELHPT'), ('4-tiempos','90EXLPT'), ('4-tiempos','90EXLHPT'), ('4-tiempos','115ELPT'), ('4-tiempos','115EXLPT'), ('4-tiempos','115ELHPT'), ('4-tiempos','115EXLHPT'), ('4-tiempos','150ELPT'), ('4-tiempos','150EXLPT'), ('4-tiempos','150EXLHPT'), ('4-tiempos','200EXLPT')
  ), reales as (
    select mo.tipo, m.codigo from public.modelos m join public.motores mo on mo.id = m.motor_id
  )
  select (select string_agg(tipo || ' ' || codigo, ', ') from (select * from esperados except select * from reales) x),
         (select string_agg(tipo || ' ' || codigo, ', ') from (select * from reales except select * from esperados) y)
    into v_faltan, v_sobran;
  if v_faltan is not null or v_sobran is not null then
    raise exception 'Los códigos no coinciden. Faltan: %. Sobran: %', v_faltan, v_sobran;
  end if;
end $$;