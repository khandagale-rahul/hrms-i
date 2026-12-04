class Currency < ApplicationRecord
  has_many :countries, dependent: :restrict_with_error

  normalizes :code, with: ->(code) { code.strip.upcase }

  validates :code, presence: true, uniqueness: true, format: { with: /\A[A-Z]{3}\z/ }
  validates :usd_rate, presence: true, numericality: { greater_than: 0 }
  validates :rate_date, presence: true
end
