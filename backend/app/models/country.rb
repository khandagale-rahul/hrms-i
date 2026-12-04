class Country < ApplicationRecord
  belongs_to :currency
  has_many :employees, dependent: :restrict_with_error

  normalizes :code, with: ->(code) { code.strip.upcase }
  normalizes :name, with: ->(name) { name.strip }

  validates :code, presence: true, uniqueness: true, format: { with: /\A[A-Z]{2}\z/ }
  validates :name, presence: true
end
