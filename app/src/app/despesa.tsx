import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Botao, Tela, moeda, styles } from '@/components/racha-ui';
import { color, radius, space, touchTarget, typography } from '@/constants/racha';
import type { Despesa } from '@/domain/acertos-da-despesa';
import { participantes, useSessao } from '@/features/sessao-racha';

function centavosDoCampo(texto: string) {
  const partes = /^(\d+)(?:,(\d{1,2}))?$/.exec(texto.trim());
  if (!partes) return NaN;
  return Number(partes[1] + (partes[2] ?? '').padEnd(2, '0'));
}

function Escolha({ nome, selecionado, onPress, multipla = false }: {
  nome: string;
  selecionado: boolean;
  onPress: () => void;
  multipla?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={multipla ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selecionado }}
      onPress={onPress}
      style={[form.choice, selecionado && form.selected]}
    >
      <Text style={[form.label, selecionado && form.checked]}>
        {selecionado ? '✓ ' : ''}{nome}
      </Text>
    </Pressable>
  );
}

export default function DespesaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { despesas } = useSessao();
  const inicial = despesas.find(despesa => String(despesa.id) === id);
  return <Formulario key={id ?? 'nova'} inicial={inicial} />;
}

function Formulario({ inicial }: { inicial?: Despesa }) {
  const router = useRouter();
  const { salvar } = useSessao();
  const [descricao, setDescricao] = useState(inicial?.descricao ?? '');
  const [valor, setValor] = useState(inicial ? moeda(inicial.totalCentavos).replace(/[^\d,]/g, '') : '');
  const [pagador, setPagador] = useState(inicial?.pagador ?? participantes[0]);
  const [consumidores, setConsumidores] = useState(inicial?.consumidores ?? []);
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const partesAssumidas = Object.fromEntries(
    Object.entries(inicial?.partesAssumidas ?? {}).filter(([pessoa]) => consumidores.includes(pessoa)),
  );

  const centavos = centavosDoCampo(valor);
  const erroDescricao = !descricao.trim();
  const erroValor = !Number.isSafeInteger(centavos) || centavos <= 0;
  const erroConsumo = consumidores.length === 0;

  function salvarDespesa() {
    setTentouSalvar(true);
    if (erroDescricao || erroValor || erroConsumo) return;
    salvar({ descricao: descricao.trim(), totalCentavos: centavos, pagador, consumidores, partesAssumidas }, inicial?.id);
    router.dismissTo('/');
  }

  return (
    <Tela titulo={inicial ? 'Editar despesa' : 'Nova despesa'} detalhe={inicial?.descricao} rodape={
      <>
        <Botao texto="Salvar despesa" onPress={salvarDespesa} />
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')} style={form.cancel}>
          <Text style={form.checked}>Voltar à sessão</Text>
        </Pressable>
      </>
    }>
      <View style={form.fieldGroup}>
        <Text style={form.label}>Descrição</Text>
        <TextInput accessibilityLabel="Descrição" value={descricao} onChangeText={setDescricao} style={form.field} />
        {tentouSalvar && erroDescricao && <Erro>Informe o nome da despesa.</Erro>}
      </View>
      <View style={form.fieldGroup}>
        <Text style={form.label}>Valor total</Text>
        <View style={form.moneyField}>
          <Text style={form.label}>R$</Text>
          <TextInput
            accessibilityLabel="Valor total em reais"
            value={valor}
            onChangeText={setValor}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={color.muted}
            style={form.moneyInput}
          />
        </View>
        {tentouSalvar && erroValor && <Erro>Informe um valor maior que zero, como 39,00.</Erro>}
      </View>
      <View style={form.fieldGroup}>
        <Text style={form.label}>Quem pagou?</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Quem pagou?" style={form.choices}>
          {participantes.map(nome => (
            <Escolha key={nome} nome={nome} selecionado={pagador === nome} onPress={() => setPagador(nome)} />
          ))}
        </View>
      </View>
      <View style={form.fieldGroup}>
        <Text style={form.label}>Quem consumiu?</Text>
        <View style={form.choices}>
          {participantes.map(nome => (
            <Escolha
              key={nome}
              nome={nome}
              multipla
              selecionado={consumidores.includes(nome)}
              onPress={() => setConsumidores(atuais => atuais.includes(nome)
                ? atuais.filter(atual => atual !== nome)
                : participantes.filter(pessoa => pessoa === nome || atuais.includes(pessoa)))}
            />
          ))}
        </View>
        {tentouSalvar && erroConsumo && <Erro>Selecione pelo menos um consumidor.</Erro>}
        {Object.entries(partesAssumidas).map(([pessoa, responsavel]) => (
          <Text key={pessoa} style={styles.body}>{responsavel} assume a parte de {pessoa}.</Text>
        ))}
      </View>
    </Tela>
  );
}

function Erro({ children }: { children: string }) {
  return <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={form.error}>{children}</Text>;
}

const field = {
  minHeight: touchTarget, borderWidth: 1, borderColor: color.border,
  backgroundColor: color.surface, borderRadius: radius.field, paddingHorizontal: space.md,
};

const form = StyleSheet.create({
  fieldGroup: { gap: space.sm },
  label: { ...typography.label, color: color.ink },
  field: { ...field, ...typography.body, color: color.ink, paddingVertical: space.sm },
  moneyField: { ...field, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  moneyInput: {
    ...typography.body, flex: 1, minHeight: touchTarget, paddingVertical: space.sm,
    color: color.ink, fontVariant: ['tabular-nums'],
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: { ...field, justifyContent: 'center', paddingVertical: space.sm },
  selected: { backgroundColor: color.selected, borderColor: color.action },
  checked: { ...typography.label, color: color.action },
  cancel: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  error: {
    ...typography.label, color: color.negative, backgroundColor: color.negativeBackground,
    padding: space.sm, borderRadius: radius.field,
  },
});
