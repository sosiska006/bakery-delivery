import { extendTheme } from "@chakra-ui/react";

const theme = extendTheme({
  fonts: {
    heading: "'Lora', Georgia, serif",
    body: "'Inter', 'IBM Plex Sans', system-ui, sans-serif",
  },

  colors: {
    paper: "#FAF7F2", // фон страницы, цвет неотбеленной муки
    surface: "#FFFFFF", // рабочие области
    ink: "#231F20", // тёмный шоколад / эспрессо
    line: "#E2D9CE", // тонкие рамки
    muted: "#6B6159", // второстепенный текст
    brand: {
      50: "#FBEFEA",
      100: "#F5D9CD",
      200: "#EDB9A3",
      300: "#E39777",
      400: "#D6764F",
      500: "#C85A32", // румяная корочка / терракота
      600: "#AB4A27",
      700: "#8C3C20",
      800: "#6D2E19",
      900: "#4F2112",
    },
    // статусы сроков годности: fg - текст, bg - фон бейджа
    ok: { fg: "#2E6F40", bg: "#EBF5EE" },
    expiring: { fg: "#B45309", bg: "#FEF3C7" },
    expired: { fg: "#B91C1C", bg: "#FEE2E2" },
    // дополнительные цвета для статусов заказов
    orderNew: { fg: "#475569", bg: "#F1F5F9" },
    orderConfirmed: { fg: "#1D4ED8", bg: "#EFF6FF" },
    orderDelivering: { fg: "#6D28D9", bg: "#F3E8FF" },
  },

  radii: { sm: "2px", md: "4px", lg: "6px" },

  // вместо теней используем рамки
  shadows: { outline: "none", sm: "none", md: "none", lg: "none" },

  styles: {
    global: {
      body: {
        bg: "paper",
        color: "ink",
        lineHeight: 1.5,
      },
      // ровные цифры в таблицах, датах, ID и полях ввода
      "table, td, th, input[type='number'], .tabular": {
        fontVariantNumeric: "tabular-nums",
      },
      // убираем нативную стрелку браузера у Chakra Select, чтобы не дублировалась с SVG-иконкой
      "select, select.chakra-select": {
        appearance: "none !important",
        "-webkit-appearance": "none !important",
        "-moz-appearance": "none !important",
        backgroundImage: "none !important",
      },
      // разрешаем перенос текста в таблицах (по умолчанию TableContainer в Chakra ставит nowrap)
      ".chakra-table__container": {
        whiteSpace: "normal",
      },
    },
  },

  components: {
    Heading: {
      baseStyle: { fontFamily: "heading", fontWeight: 600, color: "ink" },
    },

    Button: {
      baseStyle: { fontWeight: 500, borderRadius: "md", boxShadow: "none" },
      variants: {
        solid: {
          bg: "brand.500",
          color: "white",
          _hover: { bg: "brand.600", _disabled: { bg: "brand.500" } },
          _active: { bg: "brand.700" },
        },
        outline: {
          bg: "surface",
          color: "ink",
          border: "1px solid",
          borderColor: "line",
          _hover: { bg: "paper", borderColor: "brand.500" },
        },
        ghost: {
          color: "ink",
          _hover: { bg: "paper" },
        },
      },
      defaultProps: { variant: "solid" },
    },

    Input: {
      variants: {
        outline: {
          field: {
            bg: "surface",
            border: "1px solid",
            borderColor: "line",
            borderRadius: "md",
            _hover: { borderColor: "#CBBFB0" },
            _focusVisible: {
              borderColor: "brand.500",
              boxShadow: "0 0 0 1px #C85A32",
            },
            _invalid: {
              borderColor: "expired.fg",
              boxShadow: "0 0 0 1px #B91C1C",
            },
          },
        },
      },
    },

    Select: {
      variants: {
        outline: {
          field: {
            appearance: "none",
            "-webkit-appearance": "none",
            "-moz-appearance": "none",
            bg: "surface",
            border: "1px solid",
            borderColor: "line",
            borderRadius: "md",
            _hover: { borderColor: "#CBBFB0" },
            _focusVisible: {
              borderColor: "brand.500",
              boxShadow: "0 0 0 1px #C85A32",
            },
            _invalid: {
              borderColor: "expired.fg",
              boxShadow: "0 0 0 1px #B91C1C",
            },
          },
        },
      },
    },

    FormLabel: {
      baseStyle: { fontSize: "sm", fontWeight: 500, color: "ink", mb: 1 },
    },

    Table: {
      sizes: {
        sm: {
          th: { px: 2.5, py: 2 },
          td: { px: 2.5, py: 2 },
        },
        md: {
          th: { px: { base: 2.5, md: 3, xl: 3.5 }, py: 3 },
          td: { px: { base: 2.5, md: 3, xl: 3.5 }, py: 3 },
        },
      },
      variants: {
        bakery: {
          table: { bg: "surface" },
          th: {
            fontFamily: "body",
            fontSize: "xs",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "muted",
            bg: "paper",
            borderBottom: "1px solid",
            borderColor: "line",
            "&[data-is-numeric=true]": { textAlign: "end" },
          },
          td: {
            fontSize: "sm",
            borderBottom: "1px solid",
            borderColor: "line",
            "&[data-is-numeric=true]": { textAlign: "end" },
          },
        },
      },
      defaultProps: { variant: "bakery" },
    },
  },
});

export default theme;