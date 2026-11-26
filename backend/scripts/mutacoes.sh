
set -u

if [ ! -d src ] || [ ! -f package.json ]; then
  echo "Rode este script dentro da pasta backend/ do projeto." >&2
  exit 1
fi

# Rede de segurança: nunca roda com a base já mutada
echo "Rodando a base sem mutação (todos os testes do grupo devem passar)..."
if ! npx jest manual.spec >/dev/null 2>&1; then
  echo "Os testes do grupo já falham sem mutação. Corrija isso antes." >&2
  exit 1
fi

TOTAL=0
KILLED=0
printf "\n%-4s %-38s %s\n" "ID" "Arquivo" "Resultado"

mutar() {
  local id="$1" arquivo="$2" sed_expr="$3"
  local backup
  backup="$(mktemp)"
  cp "$arquivo" "$backup"

  sed -i "$sed_expr" "$arquivo"

  if cmp -s "$arquivo" "$backup"; then
    printf "%-4s %-38s %s\n" "$id" "$arquivo" "ATENÇÃO: mutação não alterou o arquivo (padrão não encontrado)"
    rm -f "$backup"
    return
  fi

  TOTAL=$((TOTAL + 1))
  if npx jest manual.spec >/tmp/mut_$id.log 2>&1; then
    printf "%-4s %-38s %s\n" "$id" "$arquivo" "NÃO percebida (testes passaram)"
  else
    KILLED=$((KILLED + 1))
    printf "%-4s %-38s %s\n" "$id" "$arquivo" "Percebida (testes falharam)"
  fi

  cp "$backup" "$arquivo"
  rm -f "$backup"
}

mutar M1 src/auth/auth.service.ts                  's/if (!user || user.senha !== pass)/if (!user)/'
mutar M2 src/auth/auth.service.ts                  's/if (existingMotorista) {/if (false) {/'
mutar M3 src/corrida/corrida.service.ts            '/if (!motorista) throw new NotFoundException/d'
mutar M4 src/corrida/corrida.service.ts            's/StatusCorrida\.INICIADA/StatusCorrida.SOLICITADA/'
mutar M5 src/corrida/corrida.service.ts            's/StatusPagamento\.PENDENTE/StatusPagamento.PAGO/'
mutar M6 src/corrida/corrida.service.ts            's/valor: corrida\.valor/valor: 0/'
mutar M7 src/passageiro/passageiro.service.ts      's/endereco\.passageiroId !== userId/endereco.passageiroId === userId/'
mutar M8 src/corrida/dto/avaliar-corrida-passageiro.dto.ts 's/@Min(1,/@Min(0,/g'

echo
echo "Mutações percebidas: $KILLED de $TOTAL"
if [ "$TOTAL" -gt 0 ]; then
  echo "Mutation score: $(( KILLED * 100 / TOTAL ))%"
fi
echo "Logs de cada rodada em /tmp/mut_M*.log"
echo "Confira com 'git status' que nenhum arquivo de src/ ficou alterado."
