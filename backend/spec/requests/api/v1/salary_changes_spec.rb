require "rails_helper"

RSpec.describe "Salary changes API", type: :request do
  let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1), current_salary: "50000.00") }
  let(:path) { "/api/v1/employees/#{employee.id}/salary_changes" }
  let(:attributes) { { amount: "55000.50", effective_on: "2025-04-01" } }

  before { create(:salary_change, employee:, amount: "50000.00", effective_on: Date.new(2024, 3, 1)) }

  describe "POST /api/v1/employees/:employee_id/salary_changes" do
    it "requires a login", :aggregate_failures do
      expect { post path, params: { salary_change: attributes }, as: :json }.not_to change(SalaryChange, :count)
      expect(response).to have_http_status(:unauthorized)
    end

    context "when logged in" do
      before { log_in }

      it "records the change and returns the employee with the new salary and history", :aggregate_failures do
        post path, params: { salary_change: attributes }, as: :json

        expect(response).to have_http_status(:created)
        expect(response.parsed_body).to include("id" => employee.id, "current_salary" => "55000.50")
        expect(response.parsed_body["salary_history"].pluck("amount", "effective_on")).to eq([ %w[55000.50 2025-04-01], %w[50000.00 2024-03-01] ])
      end

      it "returns each field's errors under the field's name", :aggregate_failures do
        post path, params: { salary_change: { amount: "", effective_on: "" } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("amount" => [ "can't be blank" ], "effective_on" => [ "can't be blank" ])
      end

      it "rejects a date outside the employment and a non-positive amount", :aggregate_failures do
        post path, params: { salary_change: { amount: "-5", effective_on: "2024-01-01" } }, as: :json

        expect(response).to have_http_status(:unprocessable_content)
        expect(response.parsed_body["errors"]).to eq("amount" => [ "must be greater than 0" ], "effective_on" => [ "must be on or after the hire date (1 March 2024)" ])
        expect(employee.salary_changes.count).to eq(1)
      end

      it "records the change for the employee in the URL, ignoring an employee id in the body", :aggregate_failures do
        other = create(:employee)

        post path, params: { salary_change: attributes.merge(employee_id: other.id) }, as: :json

        expect(response).to have_http_status(:created)
        expect([ employee.salary_changes.count, other.salary_changes.count ]).to eq([ 2, 0 ])
      end

      it "returns 404 for an unknown employee", :aggregate_failures do
        post "/api/v1/employees/0/salary_changes", params: { salary_change: attributes }, as: :json

        expect(response).to have_http_status(:not_found)
        expect(response.parsed_body).to eq("error" => "Employee not found")
      end

      it "returns 400 without the change", :aggregate_failures do
        [ {}, { salary_change: "55000" } ].each do |params|
          post(path, params:, as: :json)

          expect(response).to have_http_status(:bad_request)
        end
      end
    end
  end
end
