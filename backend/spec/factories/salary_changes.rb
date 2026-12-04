FactoryBot.define do
  factory :salary_change do
    employee
    amount { "50000.00" }
    effective_on { employee.hire_date }
  end
end
