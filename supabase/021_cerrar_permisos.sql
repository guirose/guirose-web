revoke truncate on table
  public.accesorios,
  public.catalogo_historial,
  public.cotizaciones,
  public.modelo_accesorios,
  public.modelo_usos,
  public.modelos,
  public.motores,
  public.publicaciones,
  public.tiktok_cuenta,
  public.tiktok_estados,
  public.usos,
  public.videos
from service_role;

revoke execute on function public.catalogo_registrar() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable()    from public, anon, authenticated;