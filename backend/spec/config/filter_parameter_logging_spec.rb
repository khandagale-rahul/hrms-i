require "rails_helper"

RSpec.describe "Parameter filtering" do # rubocop:disable RSpec/DescribeClass
  it "keeps salary amounts out of the logs" do
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)

    expect(filter.filter("current_salary" => "85000", "amount" => "90000"))
      .to eq("current_salary" => "[FILTERED]", "amount" => "[FILTERED]")
  end
end
