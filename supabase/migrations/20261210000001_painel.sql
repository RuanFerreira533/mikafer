-- MikaFer: libera o painel para o usuário da loja e cria o espaço das fotos.
-- Antes: criar o usuário em Authentication > Users. Depois: colar tudo no SQL Editor e clicar em Run (uma vez só).

begin;

-- só continua se existir exatamente um usuário, para não dar acesso a quem não deve
do $$ begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Precisa existir exatamente 1 usuário em Authentication > Users';
  end if;
end $$;

insert into public.equipe (user_id) select id from auth.users;

alter table public.produtos add column foto text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']);

create policy "equipe envia foto" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'produtos' and exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe ve as fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'produtos' and exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe apaga foto" on storage.objects
  for delete to authenticated
  using (bucket_id = 'produtos' and exists (select 1 from public.equipe where user_id = (select auth.uid())));

commit;

select 'pronto' as resultado;
