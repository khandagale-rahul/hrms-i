class SalaryChange < ApplicationRecord
  DUPLICATE_DATE = "already has a salary change on this date".freeze

  belongs_to :employee

  validates :amount, presence: true, numericality: { greater_than: 0, less_than: 10**10, allow_nil: true }
  validates :effective_on, presence: true, uniqueness: { scope: :employee_id, message: DUPLICATE_DATE }

  # True when the unique (employee, date) index stopped a save that passed the uniqueness validation.
  def self.duplicate_date?(error)
    error.message.include?("index_salary_changes_on_employee_id_and_effective_on")
  end
end
