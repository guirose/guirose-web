create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'motores' then
    if new.hp <> old.hp
       and exists (select 1 from public.modelos where motor_id = old.id) then
      raise exception 'No se puede cambiar la potencia de un motor que ya tiene modelos';
    end if;
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

-- 1. Columnas nuevas
alter table public.accesorios add column if not exists familia text not null default 'otro'
  check (familia in (
    'helice', 'cable-aceleracion', 'chapa', 'extension',
    'bateria', 'cable-bateria', 'protector-terminal', 'interruptor-bateria',
    'bornes', 'caja-empalmes', 'tacometro', 'bisel', 'mazo',
    'manguera-combustible', 'filtro', 'manguera-corrugada', 'tanque', 'abrazadera',
    'control-remoto', 'base-interruptor', 'interruptor-parada', 'sensor-presion',
    'barra-union', 'flo-torq', 'pernos', 'manual', 'otro'));
-- largo en pies (cables, arnés, extensiones, mangueras)
alter table public.accesorios add column if not exists pies numeric(5, 1)
  check (pies > 0);
-- solo las hélices tienen material
alter table public.accesorios add column if not exists material text
  check (material in ('aluminio', 'acero-inox'));
-- lo que distingue a un accesorio de otro de su familia: 3X16X13, SC1000, Con sensor…
alter table public.accesorios add column if not exists variante text
  check (char_length(variante) between 1 and 60);

alter table public.accesorios drop constraint if exists accesorios_material_solo_helice;
alter table public.accesorios add constraint accesorios_material_solo_helice
  check (material is null or familia = 'helice');

-- el visitante también ve estos datos (no son secretos)
grant select (familia, pies, material, variante) on public.accesorios to anon, authenticated;

-- 2. Accesorios (cada producto una vez). Columnas: erp_id, descripción, nombre para
--    la web, familia, pies, material, variante
insert into public.accesorios (erp_id, descripcion, nombre, familia, pies, material, variante, origen)
select v.erp_id, v.descripcion, v.nombre, v.familia, v.pies, v.material, v.variante, 'csv'
from (values
  (null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'Manual de usuario y guía rápida', 'manual', null, null, null),
  (null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'Tacómetro SmartCraft SC1000', 'tacometro', null, null, 'SC1000'),
  (null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'Barra de unión de dirección mecánica', 'barra-union', null, null, null),
  (null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'Cables de batería (+ y −)', 'cable-bateria', null, null, null),
  (null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'Filtro separador de agua', 'filtro', null, null, 'Sin sensor'),
  (null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'Pernos de anclaje', 'pernos', null, null, '4.5" x 1/2"'),
  (null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'Kit de manguera de combustible', 'manguera-combustible', null, null, 'Kit'),
  ('8M4507538', 'CONTROL REMOTO TIPO CONSOLA [GEN II]', 'Control remoto tipo consola Gen II', 'control-remoto', null, null, 'Gen II'),
  ('879305A01', 'BASE P/INTERRUPTOR DE ENCENDIDO DE MOTOR', 'Base del interruptor de encendido', 'base-interruptor', null, null, null),
  ('19674A07', 'INTERRUPTOR DE PARADA DE EMERGENCIA', 'Interruptor de parada de emergencia', 'interruptor-parada', null, null, null),
  ('8M0165557', 'CAJA DE EMPALMES (5 ENTRADAS)', 'Caja de empalmes de 5 entradas', 'caja-empalmes', null, null, '5 entradas'),
  ('6006', 'INTERRUPTOR DE BATERIA (ON/OFF)', 'Interruptor de batería', 'interruptor-bateria', null, null, null),
  ('260325', 'SET DE BORNES PARA BATERIA (Pack x 2 unid.)', 'Bornes de batería', 'bornes', null, null, null),
  ('4018', 'PROTECTOR DE TERMINAL DE BATERIA (Pack x 2 unid.)', 'Protector de terminal de batería', 'protector-terminal', null, null, null),
  ('80D26R', 'BATERIA [70A/13 PLACAS/600 CCA] -BOSCH-', 'Batería Bosch', 'bateria', null, null, '70A / 13 placas / 600 CCA'),
  ('77338A45', 'HELICE (3X14X11) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X14X11'),
  ('77340A45', 'HELICE (3X14X13) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X14X13'),
  ('8M0082554', 'CABLE DE ACELERACION/CAMBIOS MERCURY (32FT / 9.8M)', 'Cable de aceleración y cambios Mercury', 'cable-aceleracion', 32, null, 'Mercury'),
  ('8M0082556', 'CABLE DE ACELERACION/CAMBIOS MERCURY (36FT / 10.9M)', 'Cable de aceleración y cambios Mercury', 'cable-aceleracion', 36, null, 'Mercury'),
  ('8M0082558', 'CABLE DE ACELERACION/CAMBIOS MERCURY (40FT / 12.2M)', 'Cable de aceleración y cambios Mercury', 'cable-aceleracion', 40, null, 'Mercury'),
  ('MACH36X42', 'CABLE DE ACELERACION/CAMBIOS UFLEX (42FT / 12.8M)', 'Cable de aceleración y cambios Uflex', 'cable-aceleracion', 42, null, 'Uflex'),
  ('MACH36X44', 'CABLE DE ACELERACION/CAMBIOS UFLEX (44FT / 13.4M)', 'Cable de aceleración y cambios Uflex', 'cable-aceleracion', 44, null, 'Uflex'),
  ('MACH36X46', 'CABLE DE ACELERACION/CAMBIOS UFLEX (46FT / 14.0M)', 'Cable de aceleración y cambios Uflex', 'cable-aceleracion', 46, null, 'Uflex'),
  ('MACH36X48', 'CABLE DE ACELERACION/CAMBIOS UFLEX (48FT / 14.6M)', 'Cable de aceleración y cambios Uflex', 'cable-aceleracion', 48, null, 'Uflex'),
  ('896537K29', 'INTERRUPTORES DE ENCENDIDO DE MOTOR CON LLAVE P/INSTALACIÓN CON ARNÉS ELECTRICO DE (30FT/9.1M)', 'Interruptor de encendido con llave', 'chapa', 30, null, null),
  ('896537K40', 'INTERRUPTORES DE ENCENDIDO DE MOTOR CON LLAVE P/INSTALACIÓN CON ARNÉS ELECTRICO DE (40FT/12.1M)', 'Interruptor de encendido con llave', 'chapa', 40, null, null),
  ('892451T06', 'EXTENSIÓN DE ARNES (6FT / 1.80M)', 'Extensión de arnés', 'extension', 6, null, null),
  ('892451T10', 'EXTENSIÓN DE ARNES (10FT / 3.05M)', 'Extensión de arnés', 'extension', 10, null, null),
  ('892451T15', 'EXTENSIÓN DE ARNES (15FT / 4.60M)', 'Extensión de arnés', 'extension', 15, null, null),
  ('892451T20', 'EXTENSIÓN DE ARNES (20FT / 6.1M)', 'Extensión de arnés', 'extension', 20, null, null),
  ('892451T25', 'EXTENSIÓN DE ARNES (25FT / 7.6M)', 'Extensión de arnés', 'extension', 25, null, null),
  ('892451T30', 'EXTENSIÓN DE ARNES (30FT / 9.1M)', 'Extensión de arnés', 'extension', 30, null, null),
  ('8M0142696', 'SENSOR DE PRESIÓN DE AGUA', 'Sensor de presión de agua', 'sensor-presion', null, null, null),
  ('M27MF', 'BATERIA [105A/17 PLACAS/570 CCA] -BOSCH-', 'Batería Bosch', 'bateria', null, null, '105A / 17 placas / 570 CCA'),
  ('116-368-0380', 'MANGUERA DE COMBUSTIBLE 3/8" (12 FT)', 'Manguera de combustible 3/8″ (12 ft)', 'manguera-combustible', 12, null, '3/8"'),
  ('184008-10', 'ABRAZADERA DE 3/8" PARA MANGUERA DE COMBUSTIBLE (Pack x 2 unid.)', 'Abrazaderas', 'abrazadera', null, null, '3/8"'),
  ('8M0088822', 'SET DE MANGUERA CORRUGADA', 'Set de manguera corrugada', 'manguera-corrugada', null, null, null),
  ('78112A45', 'HELICE (3X16X11) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X16X11'),
  ('78114A45', 'HELICE (3X16X13) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X16X13'),
  ('8M0059531', 'SENSOR DE PRESIÓN DE AGUA', 'Sensor de presión de agua', 'sensor-presion', null, null, null),
  ('8M0062693', 'SET DE MANGUERA CORRUGADA', 'Set de manguera corrugada', 'manguera-corrugada', null, null, null),
  ('8M0149598', 'SET DE MANGUERA CORRUGADA', 'Set de manguera corrugada', 'manguera-corrugada', null, null, null),
  ('8M0135641', 'TACOMETRO SC1000', 'Tacómetro SmartCraft SC1000', 'tacometro', null, null, 'SC1000'),
  ('8M0214969', 'BISEL NEGRO (85MM)', 'Bisel negro del tacómetro', 'bisel', null, null, '85 mm'),
  ('8M0127682', 'MAZO CLEAN POWER CON DTS (15FT/4.6M)', 'Mazo Clean Power con DTS', 'mazo', 15, null, null),
  ('8M0101601', 'FLO-TORQ SSR-HD DE TRABAJO PESADO DE 1.25"', 'Flo-Torq SSR-HD (cubo de hélice)', 'flo-torq', null, null, 'SSR-HD 1.25"'),
  ('8M0109543', 'FILTRO SEPARADOR DE AGUA CON SENSOR [QUICKSILVER]', 'Filtro separador de agua con sensor', 'filtro', null, null, 'Con sensor'),
  ('8M0151227', 'HELICE (3X15.6X13) ACERO INOX', 'Hélice de acero inoxidable', 'helice', null, 'acero-inox', '3X15.6X13'),
  (null, 'TANQUE DE COMBUSTIBLE (3 GAL / 12 L)', 'Tanque de combustible', 'tanque', null, null, '3 gal / 12 L'),
  (null, 'HELICE (3X9.3X9) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X9.3X9'),
  ('8M0050399', 'TACOMETRO / HOROMETRO [Tiny Tacho]', 'Tiny Tacho (tacómetro y horómetro)', 'tacometro', null, null, 'Tiny Tacho'),
  (null, 'TANQUE DE COMBUSTIBLE (6 GAL / 25 L)', 'Tanque de combustible', 'tanque', null, null, '6 gal / 25 L'),
  (null, 'HELICE (3X9.5X11) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X9.5X11'),
  (null, 'TANQUE DE COMBUSTIBLE (6.6 GAL / 25 L)', 'Tanque de combustible', 'tanque', null, null, '6.6 gal / 25 L'),
  (null, 'HELICE (3X9.9X11) ALUMINIO', 'Hélice de aluminio', 'helice', null, 'aluminio', '3X9.9X11')
) as v (erp_id, descripcion, nombre, familia, pies, material, variante)
on conflict do nothing;

-- 3. Equipamiento de cada modelo. Columnas: tipo, modelo, erp_id del accesorio
--    (o su descripción si no tiene código), categoría, grupo, cantidad (vacía = la
--    elige el cliente), orden
insert into public.modelo_accesorios (modelo_id, accesorio_id, categoria, grupo, cantidad, orden)
select m.id, a.id, v.categoria, v.grupo, v.cantidad::smallint, v.orden::smallint
from (values
  ('4-tiempos', '60EXLPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '60EXLPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '60EXLPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '60EXLPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '60EXLPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '60EXLPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '60EXLPT', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 70),
  ('4-tiempos', '60EXLPT', '8M4507538', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '60EXLPT', '879305A01', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '60EXLPT', '19674A07', null, 'obligatorio', null, 1, 100),
  ('4-tiempos', '60EXLPT', '8M0165557', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '60EXLPT', '6006', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '60EXLPT', '260325', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '60EXLPT', '4018', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '60EXLPT', '80D26R', null, 'opcional', null, 1, 150),
  ('4-tiempos', '60EXLPT', '77338A45', null, 'medida', 'helice', 1, 160),
  ('4-tiempos', '60EXLPT', '77340A45', null, 'medida', 'helice', 1, 170),
  ('4-tiempos', '60EXLPT', '8M0082554', null, 'medida', 'cable', 2, 180),
  ('4-tiempos', '60EXLPT', '8M0082556', null, 'medida', 'cable', 2, 190),
  ('4-tiempos', '60EXLPT', '8M0082558', null, 'medida', 'cable', 2, 200),
  ('4-tiempos', '60EXLPT', 'MACH36X42', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '60EXLPT', 'MACH36X44', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '60EXLPT', 'MACH36X46', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '60EXLPT', 'MACH36X48', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '60EXLPT', '896537K29', null, 'medida', 'llave', 1, 250),
  ('4-tiempos', '60EXLPT', '896537K40', null, 'medida', 'llave', 1, 260),
  ('4-tiempos', '60EXLPT', '892451T06', null, 'medida', 'extension', null, 270),
  ('4-tiempos', '60EXLPT', '892451T10', null, 'medida', 'extension', null, 280),
  ('4-tiempos', '60EXLPT', '892451T15', null, 'medida', 'extension', null, 290),
  ('4-tiempos', '60EXLPT', '892451T20', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '60EXLPT', '892451T25', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '60EXLPT', '892451T30', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '75ELPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '75ELPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '75ELPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '75ELPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '75ELPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '75ELPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '75ELPT', '8M4507538', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '75ELPT', '879305A01', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '75ELPT', '19674A07', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '75ELPT', '8M0142696', null, 'obligatorio', null, 1, 100),
  ('4-tiempos', '75ELPT', '8M0165557', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '75ELPT', '6006', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '75ELPT', '260325', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '75ELPT', '4018', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '75ELPT', 'M27MF', null, 'opcional', null, 1, 150),
  ('4-tiempos', '75ELPT', '116-368-0380', null, 'obligatorio', null, 1, 160),
  ('4-tiempos', '75ELPT', '184008-10', null, 'obligatorio', null, 1, 170),
  ('4-tiempos', '75ELPT', '8M0088822', null, 'obligatorio', null, 1, 180),
  ('4-tiempos', '75ELPT', '78112A45', null, 'medida', 'helice', 1, 190),
  ('4-tiempos', '75ELPT', '78114A45', null, 'medida', 'helice', 1, 200),
  ('4-tiempos', '75ELPT', '8M0082554', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '75ELPT', '8M0082556', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '75ELPT', '8M0082558', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '75ELPT', 'MACH36X42', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '75ELPT', 'MACH36X44', null, 'medida', 'cable', 2, 250),
  ('4-tiempos', '75ELPT', 'MACH36X46', null, 'medida', 'cable', 2, 260),
  ('4-tiempos', '75ELPT', 'MACH36X48', null, 'medida', 'cable', 2, 270),
  ('4-tiempos', '75ELPT', '896537K29', null, 'medida', 'llave', 1, 280),
  ('4-tiempos', '75ELPT', '896537K40', null, 'medida', 'llave', 1, 290),
  ('4-tiempos', '75ELPT', '892451T06', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '75ELPT', '892451T10', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '75ELPT', '892451T15', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '75ELPT', '892451T20', null, 'medida', 'extension', null, 330),
  ('4-tiempos', '75ELPT', '892451T25', null, 'medida', 'extension', null, 340),
  ('4-tiempos', '75ELPT', '892451T30', null, 'medida', 'extension', null, 350),
  ('4-tiempos', '90EXLPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '90EXLPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '90EXLPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '90EXLPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '90EXLPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '90EXLPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '90EXLPT', '8M4507538', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '90EXLPT', '879305A01', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '90EXLPT', '19674A07', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '90EXLPT', '8M0142696', null, 'obligatorio', null, 1, 100),
  ('4-tiempos', '90EXLPT', '8M0165557', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '90EXLPT', '6006', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '90EXLPT', '260325', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '90EXLPT', '4018', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '90EXLPT', 'M27MF', null, 'opcional', null, 1, 150),
  ('4-tiempos', '90EXLPT', '116-368-0380', null, 'obligatorio', null, 1, 160),
  ('4-tiempos', '90EXLPT', '184008-10', null, 'obligatorio', null, 1, 170),
  ('4-tiempos', '90EXLPT', '8M0088822', null, 'obligatorio', null, 1, 180),
  ('4-tiempos', '90EXLPT', '78112A45', null, 'medida', 'helice', 1, 190),
  ('4-tiempos', '90EXLPT', '78114A45', null, 'medida', 'helice', 1, 200),
  ('4-tiempos', '90EXLPT', '8M0082554', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '90EXLPT', '8M0082556', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '90EXLPT', '8M0082558', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '90EXLPT', 'MACH36X42', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '90EXLPT', 'MACH36X44', null, 'medida', 'cable', 2, 250),
  ('4-tiempos', '90EXLPT', 'MACH36X46', null, 'medida', 'cable', 2, 260),
  ('4-tiempos', '90EXLPT', 'MACH36X48', null, 'medida', 'cable', 2, 270),
  ('4-tiempos', '90EXLPT', '896537K29', null, 'medida', 'llave', 1, 280),
  ('4-tiempos', '90EXLPT', '896537K40', null, 'medida', 'llave', 1, 290),
  ('4-tiempos', '90EXLPT', '892451T06', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '90EXLPT', '892451T10', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '90EXLPT', '892451T15', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '90EXLPT', '892451T20', null, 'medida', 'extension', null, 330),
  ('4-tiempos', '90EXLPT', '892451T25', null, 'medida', 'extension', null, 340),
  ('4-tiempos', '90EXLPT', '892451T30', null, 'medida', 'extension', null, 350),
  ('4-tiempos', '115EXLPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '115EXLPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '115EXLPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '115EXLPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '115EXLPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '115EXLPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '115EXLPT', '8M4507538', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '115EXLPT', '879305A01', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '115EXLPT', '19674A07', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '115EXLPT', '8M0142696', null, 'obligatorio', null, 1, 100),
  ('4-tiempos', '115EXLPT', '8M0165557', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '115EXLPT', '6006', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '115EXLPT', '260325', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '115EXLPT', '4018', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '115EXLPT', 'M27MF', null, 'opcional', null, 1, 150),
  ('4-tiempos', '115EXLPT', '116-368-0380', null, 'obligatorio', null, 1, 160),
  ('4-tiempos', '115EXLPT', '184008-10', null, 'obligatorio', null, 1, 170),
  ('4-tiempos', '115EXLPT', '8M0088822', null, 'obligatorio', null, 1, 180),
  ('4-tiempos', '115EXLPT', '78112A45', null, 'medida', 'helice', 1, 190),
  ('4-tiempos', '115EXLPT', '78114A45', null, 'medida', 'helice', 1, 200),
  ('4-tiempos', '115EXLPT', '8M0082554', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '115EXLPT', '8M0082556', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '115EXLPT', '8M0082558', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '115EXLPT', 'MACH36X42', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '115EXLPT', 'MACH36X44', null, 'medida', 'cable', 2, 250),
  ('4-tiempos', '115EXLPT', 'MACH36X46', null, 'medida', 'cable', 2, 260),
  ('4-tiempos', '115EXLPT', 'MACH36X48', null, 'medida', 'cable', 2, 270),
  ('4-tiempos', '115EXLPT', '896537K29', null, 'medida', 'llave', 1, 280),
  ('4-tiempos', '115EXLPT', '896537K40', null, 'medida', 'llave', 1, 290),
  ('4-tiempos', '115EXLPT', '892451T06', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '115EXLPT', '892451T10', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '115EXLPT', '892451T15', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '115EXLPT', '892451T20', null, 'medida', 'extension', null, 330),
  ('4-tiempos', '115EXLPT', '892451T25', null, 'medida', 'extension', null, 340),
  ('4-tiempos', '115EXLPT', '892451T30', null, 'medida', 'extension', null, 350),
  ('4-tiempos', '150EXLPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '150EXLPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '150EXLPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '150EXLPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '150EXLPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '150EXLPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '150EXLPT', '8M4507538', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '150EXLPT', '879305A01', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '150EXLPT', '19674A07', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '150EXLPT', '8M0059531', null, 'obligatorio', null, 1, 100),
  ('4-tiempos', '150EXLPT', '8M0165557', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '150EXLPT', '6006', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '150EXLPT', '260325', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '150EXLPT', '4018', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '150EXLPT', 'M27MF', null, 'opcional', null, 1, 150),
  ('4-tiempos', '150EXLPT', '116-368-0380', null, 'obligatorio', null, 1, 160),
  ('4-tiempos', '150EXLPT', '184008-10', null, 'obligatorio', null, 1, 170),
  ('4-tiempos', '150EXLPT', '8M0062693', null, 'obligatorio', null, 1, 180),
  ('4-tiempos', '150EXLPT', '78112A45', null, 'medida', 'helice', 1, 190),
  ('4-tiempos', '150EXLPT', '78114A45', null, 'medida', 'helice', 1, 200),
  ('4-tiempos', '150EXLPT', '8M0082554', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '150EXLPT', '8M0082556', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '150EXLPT', '8M0082558', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '150EXLPT', 'MACH36X42', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '150EXLPT', 'MACH36X44', null, 'medida', 'cable', 2, 250),
  ('4-tiempos', '150EXLPT', 'MACH36X46', null, 'medida', 'cable', 2, 260),
  ('4-tiempos', '150EXLPT', 'MACH36X48', null, 'medida', 'cable', 2, 270),
  ('4-tiempos', '150EXLPT', '896537K29', null, 'medida', 'llave', 1, 280),
  ('4-tiempos', '150EXLPT', '896537K40', null, 'medida', 'llave', 1, 290),
  ('4-tiempos', '150EXLPT', '892451T06', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '150EXLPT', '892451T10', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '150EXLPT', '892451T15', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '150EXLPT', '892451T20', null, 'medida', 'extension', null, 330),
  ('4-tiempos', '150EXLPT', '892451T25', null, 'medida', 'extension', null, 340),
  ('4-tiempos', '150EXLPT', '892451T30', null, 'medida', 'extension', null, 350),
  ('4-tiempos', '200EXLPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '200EXLPT', '8M4507538', null, 'obligatorio', null, 1, 20),
  ('4-tiempos', '200EXLPT', '879305A01', null, 'obligatorio', null, 1, 30),
  ('4-tiempos', '200EXLPT', '19674A07', null, 'obligatorio', null, 1, 40),
  ('4-tiempos', '200EXLPT', '8M0142696', null, 'obligatorio', null, 1, 50),
  ('4-tiempos', '200EXLPT', '8M0165557', null, 'obligatorio', null, 1, 60),
  ('4-tiempos', '200EXLPT', '6006', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '200EXLPT', '260325', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '200EXLPT', '4018', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '200EXLPT', 'M27MF', null, 'opcional', null, 1, 100),
  ('4-tiempos', '200EXLPT', '116-368-0380', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '200EXLPT', '184008-10', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '200EXLPT', '8M0149598', null, 'obligatorio', null, 1, 130),
  ('4-tiempos', '200EXLPT', '8M0135641', null, 'obligatorio', null, 1, 140),
  ('4-tiempos', '200EXLPT', '8M0214969', null, 'obligatorio', null, 1, 150),
  ('4-tiempos', '200EXLPT', '8M0127682', null, 'obligatorio', null, 1, 160),
  ('4-tiempos', '200EXLPT', '8M0101601', null, 'obligatorio', null, 1, 170),
  ('4-tiempos', '200EXLPT', '8M0109543', null, 'obligatorio', null, 1, 180),
  ('4-tiempos', '200EXLPT', '8M0151227', null, 'medida', 'helice', 1, 190),
  ('4-tiempos', '200EXLPT', '8M0082554', null, 'medida', 'cable', 2, 200),
  ('4-tiempos', '200EXLPT', '8M0082556', null, 'medida', 'cable', 2, 210),
  ('4-tiempos', '200EXLPT', '8M0082558', null, 'medida', 'cable', 2, 220),
  ('4-tiempos', '200EXLPT', 'MACH36X42', null, 'medida', 'cable', 2, 230),
  ('4-tiempos', '200EXLPT', 'MACH36X44', null, 'medida', 'cable', 2, 240),
  ('4-tiempos', '200EXLPT', 'MACH36X46', null, 'medida', 'cable', 2, 250),
  ('4-tiempos', '200EXLPT', 'MACH36X48', null, 'medida', 'cable', 2, 260),
  ('4-tiempos', '200EXLPT', '896537K29', null, 'medida', 'llave', 1, 270),
  ('4-tiempos', '200EXLPT', '896537K40', null, 'medida', 'llave', 1, 280),
  ('4-tiempos', '200EXLPT', '892451T06', null, 'medida', 'extension', null, 290),
  ('4-tiempos', '200EXLPT', '892451T10', null, 'medida', 'extension', null, 300),
  ('4-tiempos', '200EXLPT', '892451T15', null, 'medida', 'extension', null, 310),
  ('4-tiempos', '200EXLPT', '892451T20', null, 'medida', 'extension', null, 320),
  ('4-tiempos', '200EXLPT', '892451T25', null, 'medida', 'extension', null, 330),
  ('4-tiempos', '200EXLPT', '892451T30', null, 'medida', 'extension', null, 340),
  ('4-tiempos', '60EXLHPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '60EXLHPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '60EXLHPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '60EXLHPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '60EXLHPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '60EXLHPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '60EXLHPT', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 70),
  ('4-tiempos', '60EXLHPT', '260325', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '60EXLHPT', '4018', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '60EXLHPT', '80D26R', null, 'opcional', null, 1, 100),
  ('4-tiempos', '60EXLHPT', '77338A45', null, 'medida', 'helice', 1, 110),
  ('4-tiempos', '60EXLHPT', '77340A45', null, 'medida', 'helice', 1, 120),
  ('4-tiempos', '75ELHPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '75ELHPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '75ELHPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '75ELHPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '75ELHPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '75ELHPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '75ELHPT', '8M0142696', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '75ELHPT', '260325', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '75ELHPT', '4018', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '75ELHPT', 'M27MF', null, 'opcional', null, 1, 100),
  ('4-tiempos', '75ELHPT', '116-368-0380', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '75ELHPT', '184008-10', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '75ELHPT', '78112A45', null, 'medida', 'helice', 1, 130),
  ('4-tiempos', '75ELHPT', '78114A45', null, 'medida', 'helice', 1, 140),
  ('4-tiempos', '90EXLHPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '90EXLHPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '90EXLHPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '90EXLHPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '90EXLHPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '90EXLHPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '90EXLHPT', '8M0142696', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '90EXLHPT', '260325', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '90EXLHPT', '4018', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '90EXLHPT', 'M27MF', null, 'opcional', null, 1, 100),
  ('4-tiempos', '90EXLHPT', '116-368-0380', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '90EXLHPT', '184008-10', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '90EXLHPT', '78112A45', null, 'medida', 'helice', 1, 130),
  ('4-tiempos', '90EXLHPT', '78114A45', null, 'medida', 'helice', 1, 140),
  ('4-tiempos', '115EXLHPT', null, 'MANUAL DE USUARIO Y GUÍA DE REFERENCIA RÁPIDA', 'incluido', null, 1, 10),
  ('4-tiempos', '115EXLHPT', null, 'KIT DE TACÓMETRO SMARTCRAFT® SC1000 FONDO NEGRO 7K', 'incluido', null, 1, 20),
  ('4-tiempos', '115EXLHPT', null, 'BARRA DE UNIÓN DE SISTEMA DE DIRECCIÓN MECÁNICA', 'incluido', null, 1, 30),
  ('4-tiempos', '115EXLHPT', null, 'SET DE CABLES DE ALIMENTACIÓN POSITIVO Y NEGATIVO', 'incluido', null, 1, 40),
  ('4-tiempos', '115EXLHPT', null, 'FILTRO DE COMBUSTIBLE SEPARADOR DE AGUA EXTERNO DE 10 MICRONES', 'incluido', null, 1, 50),
  ('4-tiempos', '115EXLHPT', null, 'SET DE PERNOS DE ANCLAJE DE 4.5'''' DE LONGITUD X 1/2'''' DE ESPESOR (PERNOS, TUERCAS Y ARANDELAS) (PACK 4 UNID.)', 'incluido', null, 1, 60),
  ('4-tiempos', '115EXLHPT', '8M0142696', null, 'obligatorio', null, 1, 70),
  ('4-tiempos', '115EXLHPT', '260325', null, 'obligatorio', null, 1, 80),
  ('4-tiempos', '115EXLHPT', '4018', null, 'obligatorio', null, 1, 90),
  ('4-tiempos', '115EXLHPT', 'M27MF', null, 'opcional', null, 1, 100),
  ('4-tiempos', '115EXLHPT', '116-368-0380', null, 'obligatorio', null, 1, 110),
  ('4-tiempos', '115EXLHPT', '184008-10', null, 'obligatorio', null, 1, 120),
  ('4-tiempos', '115EXLHPT', '78112A45', null, 'medida', 'helice', 1, 130),
  ('4-tiempos', '115EXLHPT', '78114A45', null, 'medida', 'helice', 1, 140),
  ('4-tiempos', '15MLH', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 10),
  ('4-tiempos', '15MLH', null, 'TANQUE DE COMBUSTIBLE (3 GAL / 12 L)', 'incluido', null, 1, 20),
  ('4-tiempos', '15MLH', null, 'HELICE (3X9.3X9) ALUMINIO', 'incluido', null, 1, 30),
  ('4-tiempos', '15MLH', '8M0050399', null, 'opcional', null, 1, 40),
  ('4-tiempos', '25MLH', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 10),
  ('4-tiempos', '25MLH', null, 'TANQUE DE COMBUSTIBLE (6 GAL / 25 L)', 'incluido', null, 1, 20),
  ('4-tiempos', '25MLH', null, 'HELICE (3X9.5X11) ALUMINIO', 'incluido', null, 1, 30),
  ('4-tiempos', '25MLH', '8M0050399', null, 'opcional', null, 1, 40),
  ('2-tiempos', '15MXLH', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 10),
  ('2-tiempos', '15MXLH', null, 'TANQUE DE COMBUSTIBLE (6.6 GAL / 25 L)', 'incluido', null, 1, 20),
  ('2-tiempos', '15MXLH', null, 'HELICE (3X9.3X9) ALUMINIO', 'incluido', null, 1, 30),
  ('2-tiempos', '15MXLH', '8M0050399', null, 'opcional', null, 1, 40),
  ('2-tiempos', '25MLH', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 10),
  ('2-tiempos', '25MLH', null, 'TANQUE DE COMBUSTIBLE (6.6 GAL / 25 L)', 'incluido', null, 1, 20),
  ('2-tiempos', '25MLH', null, 'HELICE (3X9.9X11) ALUMINIO', 'incluido', null, 1, 30),
  ('2-tiempos', '25MLH', '8M0050399', null, 'incluido', null, 1, 40),
  ('2-tiempos', '40MXLH', null, 'KIT DE MANGUERA DE COMBUSTIBLE', 'incluido', null, 1, 10),
  ('2-tiempos', '40MXLH', null, 'TANQUE DE COMBUSTIBLE (6.6 GAL / 25 L)', 'incluido', null, 1, 20),
  ('2-tiempos', '40MXLH', null, 'HELICE (3X9.9X11) ALUMINIO', 'incluido', null, 1, 30),
  ('2-tiempos', '40MXLH', '8M0050399', null, 'incluido', null, 1, 40)
) as v (tipo, modelo, erp_id, descripcion, categoria, grupo, cantidad, orden)
join public.motores mo on mo.tipo = v.tipo
join public.modelos m  on m.motor_id = mo.id and m.codigo = v.modelo
join public.accesorios a
  on (v.erp_id is not null and a.erp_id = v.erp_id)
  or (v.erp_id is null and a.erp_id is null and a.descripcion = v.descripcion)
on conflict do nothing;

-- 4. Comprobación: cada modelo tiene todos sus ítems del Excel
do $$
declare
  v_mal text;
begin
  with esperados (tipo, modelo, items) as (values
    ('4-tiempos', '60EXLPT', 32), ('4-tiempos', '75ELPT', 35), ('4-tiempos', '90EXLPT', 35), ('4-tiempos', '115EXLPT', 35), ('4-tiempos', '150EXLPT', 35), ('4-tiempos', '200EXLPT', 34), ('4-tiempos', '60EXLHPT', 12), ('4-tiempos', '75ELHPT', 14), ('4-tiempos', '90EXLHPT', 14), ('4-tiempos', '115EXLHPT', 14), ('4-tiempos', '15MLH', 4), ('4-tiempos', '25MLH', 4), ('2-tiempos', '15MXLH', 4), ('2-tiempos', '25MLH', 4), ('2-tiempos', '40MXLH', 4)
  ), reales as (
    select mo.tipo, m.codigo as modelo, count(*) as items
    from public.modelo_accesorios ma
    join public.modelos m  on m.id = ma.modelo_id
    join public.motores mo on mo.id = m.motor_id
    group by mo.tipo, m.codigo
  )
  select string_agg(e.tipo || ' ' || e.modelo || ' (esperados ' || e.items
                    || ', hay ' || coalesce(r.items, 0) || ')', ', ')
    into v_mal
    from esperados e
    left join reales r on r.tipo = e.tipo and r.modelo = e.modelo
   where coalesce(r.items, 0) < e.items;
  if v_mal is not null then
    raise exception 'Faltan ítems de equipamiento en: %', v_mal;
  end if;
end $$;