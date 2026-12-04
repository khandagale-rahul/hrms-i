class Employee < ApplicationRecord
  belongs_to :country
  belongs_to :department
  belongs_to :job_title
  has_many :salary_changes, dependent: :restrict_with_error

  enum :status, { active: "active", left: "left" }, default: "active", validate: true

  delegate :currency, to: :country, allow_nil: true

  normalizes :email, with: ->(email) { email.strip.downcase }

  validates :full_name, presence: true
  validates :email, presence: true, uniqueness: { case_sensitive: false },
    format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :hire_date, presence: true, comparison: { less_than_or_equal_to: -> { Date.current } }
  validates :current_salary, presence: true, numericality: { greater_than: 0, less_than: 10**10 }
  validates :left_on, presence: true, if: :left?
  validates :left_on, absence: true, unless: :left?
  validates :left_on, comparison: { greater_than_or_equal_to: :hire_date }, if: -> { left_on && hire_date }
end
