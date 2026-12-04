FactoryBot.define do
  factory :currency do
    sequence(:code, "AAA")
    usd_rate { "1.25" }
    rate_date { Date.new(2026, 12, 1) }
  end
end
