const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Regras que permitem calcular a duração de um serviço no momento da marcação.
const regrasTempoSchema = new Schema(
  {
    tipo: { type: String, enum: ['fixo', 'por_m2', 'opcoes'], default: 'fixo' },
    tempo_base: { type: Number, min: 0, max: 540, required: true },
    fator: { type: Number, min: 0 }, // minutos por m², em `por_m2`
    opcoes: { type: Map, of: Number }, // nome da opção → minutos extra
  },
  { _id: false }
);

regrasTempoSchema.pre('validate', function () {
  if (!(this.tempo_base > 0)) {
    this.invalidate('tempo_base', 'O tempo base tem de ser maior do que zero');
  }
  if (this.tipo === 'por_m2') {
    if (this.fator === undefined || this.fator === null) {
      this.invalidate('fator', 'O fator é obrigatório em regras por_m2');
    } else if (!(this.fator > 0)) {
      this.invalidate('fator', 'O fator tem de ser maior do que zero');
    }
  }
  if (this.tipo === 'opcoes') {
    const total = this.opcoes instanceof Map ? this.opcoes.size : Object.keys(this.opcoes || {}).length;
    if (total === 0) this.invalidate('opcoes', 'É preciso pelo menos uma opção');
    const entradas = this.opcoes instanceof Map ? [...this.opcoes.entries()] : Object.entries(this.opcoes || {});
    for (const [nome, minutos] of entradas) {
      if (!(Number(minutos) >= 0)) this.invalidate(`opcoes.${nome}`, 'Os minutos de cada opção têm de ser maiores ou iguais a zero');
      if (this.tempo_base + Number(minutos) > 540) this.invalidate(`opcoes.${nome}`, 'A duração total não pode exceder 540 minutos');
    }
  }
});

const serviceSchema = new Schema(
  {
    prestadorId: { type: String, required: true, index: true },
    categoriaId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    titulo: { type: String, required: true, maxlength: 120 },
    descricao: { type: String, default: '', maxlength: 3000 },
    preco: { type: Number, default: 0, min: 0, max: 100000 },
    zona: { type: String, default: '', index: true, maxlength: 80 },
    ativo: { type: Boolean, default: true, index: true },
    imagens: { type: [String], default: [] },
    isSeed: { type: Boolean, default: false },
    regras_tempo: {
      type: regrasTempoSchema,
      default: () => ({ tipo: 'fixo', tempo_base: 60 }),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);
