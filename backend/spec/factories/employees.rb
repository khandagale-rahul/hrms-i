FactoryBot.define do
  factory :employee do
    sequence(:full_name) { |n| "Employee #{n}" }
    sequence(:email) { |n| "employee#{n}@example.com" }
    country
    department
    job_title
    hire_date { Date.new(2022, 4, 1) }
    current_salary { "50000.00" }

    trait :left do
      status { "left" }
      left_on { Date.new(2025, 6, 30) }
    end
  end
end
