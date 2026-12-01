export const STROOPS_PER_XLM = 10_000_000;
export const OPERATOR_SHARE_BPS = 9_500;
export const LOYALTY_POINTS_PER_RIDE = 10;

export const STELLAR_NETWORKS = {
  testnet: {
    name: "testnet",
    horizonUrl: "https://horizon-testnet.stellar.org",
    sorobanRpcUrl: "https://soroban-testnet.stellar.org",
    friendbotUrl: "https://friendbot.stellar.org",
    networkPassphrase: "Test SDF Network ; September 2015",
    explorerUrl: "https://stellar.expert/explorer/testnet",
  },
  mainnet: {
    name: "mainnet",
    horizonUrl: "https://horizon.stellar.org",
    sorobanRpcUrl: "https://mainnet.sorobanrpc.com",
    friendbotUrl: null,
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    explorerUrl: "https://stellar.expert/explorer/public",
  },
};

export const TRANSIT_TREASURY_PUBLIC_KEY =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

export const SAMPLE_COMMUTER_PUBLIC_KEY =
  "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ";

export const DEFAULT_ROUTES = [
  {
    code: "CORREDOR-301",
    shortCode: "C301",
    name: "Corredor Azul 301 (Amancaes - Barranco)",
    corridor: "Corredor Azul",
    farePen: 2.35,
    fareXlm: "0.6500000",
    fareStroops: 6_500_000,
    operatorName: "Consorcio Transporte Azul S.A.",
    operatorPublicKey:
      "GB7TAYRUZGE6TVT7K55SSNXKW3OP5R4G6K5N6L6M7N2O3P4Q5R6S7T2U",
    stops: [
      "Amancaes",
      "Alcazar",
      "Tacna",
      "Garcilaso",
      "Arequipa / Risso",
      "Ov. Miraflores",
      "Barranco",
    ],
    active: true,
  },
  {
    code: "METRO-EX1",
    shortCode: "EX1",
    name: "Metropolitano Expreso 1 (Naranjal - Matellini)",
    corridor: "Metropolitano",
    farePen: 3.20,
    fareXlm: "0.9000000",
    fareStroops: 9_000_000,
    operatorName: "ATU Troncal Norte-Sur",
    operatorPublicKey:
      "GC5SXLNAM3C4V5B6N7M2K3J2H3G4F5D6S7A2Q3W4E5R6T7Y2U3I4O5P6",
    stops: [
      "Estacion Naranjal",
      "Estacion Central",
      "Javier Prado",
      "Canaval y Moreyra",
      "Angamos",
      "Matellini",
    ],
    active: true,
  },
  {
    code: "ROJO-201",
    shortCode: "R201",
    name: "Corredor Rojo 201 (Ceres - La Marina)",
    corridor: "Corredor Rojo",
    farePen: 2.40,
    fareXlm: "0.7000000",
    fareStroops: 7_000_000,
    operatorName: "Operadora Javier Prado Este",
    operatorPublicKey:
      "GD2A3B4C5D6E7F2G3H4J5K6L7M2N3P4Q5R6S7T2U3V4W5X6Y7Z2A3B4C",
    stops: [
      "Ceres Medio",
      "Ov. Huarochiri",
      "Jockey Plaza",
      "Aviacion",
      "Petit Thouars",
      "Sucre / La Marina",
    ],
    active: true,
  },
  {
    code: "ALIM-PUCP",
    shortCode: "PUCP",
    name: "Alimentador Universitario (PUCP - San Miguel)",
    corridor: "Alimentador",
    farePen: 1.50,
    fareXlm: "0.4500000",
    fareStroops: 4_500_000,
    operatorName: "Ruta Universitaria Oeste",
    operatorPublicKey:
      "GA7B6C5D4E3F2G7H6J5K4L3M2N7P6Q5R4S3T2U7V6W5X4Y3Z2A7B6C5D",
    stops: [
      "Puerta Principal PUCP",
      "Av. Universitaria",
      "Plaza San Miguel",
      "Av. La Mar",
      "Circuito Playas",
    ],
    active: true,
  },
];
