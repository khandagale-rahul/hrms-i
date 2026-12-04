FactoryBot.define do
  factory :job_title do
    sequence(:name) { |n| "Job title #{n}" }
  end
end
