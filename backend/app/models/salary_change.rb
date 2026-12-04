class SalaryChange < ApplicationRecord
  belongs_to :employee

  validates :amount, presence: true, numericality: { greater_than: 0, less_than: 10**10 }
  validates :effective_on, presence: true, uniqueness: { scope: :employee_id }
end
