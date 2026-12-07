module Types
  class TaxCategoryType < GraphQL::Schema::Enum
    value "STANDARD", "標準税率 10%", value: "standard"
    value "REDUCED", "軽減税率 8%", value: "reduced"
    value "EXEMPT", "非課税", value: "exempt"
  end
end
