-- Um único save por conta autenticada.
create table if not exists public.cultivation_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  save_data jsonb not null,
  saved_at timestamptz not null default now()
);

alter table public.cultivation_saves enable row level security;

drop policy if exists "Cada usuário lê o próprio save" on public.cultivation_saves;
drop policy if exists "Cada usuário cria o próprio save" on public.cultivation_saves;
drop policy if exists "Cada usuário atualiza o próprio save" on public.cultivation_saves;

create policy "Cada usuário lê o próprio save"
  on public.cultivation_saves
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Cada usuário cria o próprio save"
  on public.cultivation_saves
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Cada usuário atualiza o próprio save"
  on public.cultivation_saves
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.cultivation_saves to authenticated;

-- Grava somente se o save ainda tiver a versão que o navegador leu.
-- p_expected_saved_at nulo significa que o navegador espera que ainda não exista save.
create or replace function public.save_cultivation_save(
  p_save_data jsonb,
  p_expected_saved_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_saved_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na conta para salvar.';
  end if;

  if p_expected_saved_at is null then
    insert into public.cultivation_saves (user_id, save_data, saved_at)
    values (auth.uid(), p_save_data, clock_timestamp())
    on conflict (user_id) do nothing
    returning saved_at into v_saved_at;
  else
    update public.cultivation_saves
       set save_data = p_save_data,
           saved_at = clock_timestamp()
     where user_id = auth.uid()
       and saved_at = p_expected_saved_at
    returning saved_at into v_saved_at;
  end if;

  if v_saved_at is null then
    return null;
  end if;
  return jsonb_build_object('saved_at', v_saved_at);
end;
$$;

revoke all on function public.save_cultivation_save(jsonb, timestamptz) from public, anon;
grant execute on function public.save_cultivation_save(jsonb, timestamptz) to authenticated;
