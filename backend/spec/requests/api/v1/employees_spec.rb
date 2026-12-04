require "rails_helper"

RSpec.describe "Employees API", type: :request do
  describe "GET /api/v1/employees" do
    it "requires a login", :aggregate_failures do
      get "/api/v1/employees"

      expect(response).to have_http_status(:unauthorized)
      expect(response.parsed_body).to eq("error" => "Not logged in")
    end

    context "when logged in" do
      before { log_in }

      it "returns the first 25 employees in code order with page details", :aggregate_failures do
        employees = create_list(:employee, 30)

        get "/api/v1/employees"

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["employees"].pluck("employee_code")).to eq(employees.first(25).map(&:employee_code))
        expect(response.parsed_body["meta"]).to eq("page" => 1, "per_page" => 25, "total_count" => 30, "total_pages" => 2)
      end

      it "returns a later page" do
        employees = create_list(:employee, 30)

        get "/api/v1/employees", params: { page: 2 }

        expect(response.parsed_body["employees"].pluck("id")).to eq(employees.last(5).map(&:id))
      end

      it "takes a page size, up to 100", :aggregate_failures do
        create_list(:employee, 3)

        get "/api/v1/employees", params: { per_page: 2 }
        expect(response.parsed_body["meta"]["per_page"]).to eq(2)

        get "/api/v1/employees", params: { per_page: 500 }
        expect(response.parsed_body["meta"]["per_page"]).to eq(100)
      end

      it "returns an empty list past the last page", :aggregate_failures do
        create(:employee)

        get "/api/v1/employees", params: { page: 5 }

        expect(response).to have_http_status(:ok)
        expect(response.parsed_body["employees"]).to eq([])
        expect(response.parsed_body["meta"]).to include("page" => 5, "total_count" => 1, "total_pages" => 1)
      end

      it "rejects a page that is not a positive whole number", :aggregate_failures do
        %w[0 -1 abc 1.5].each do |page|
          get "/api/v1/employees", params: { page: }

          expect(response).to have_http_status(:bad_request)
          expect(response.parsed_body).to eq("error" => "Page must be a positive whole number")
        end
      end

      it "returns each employee with names, currency and the salary as a string" do
        employee = create(:employee, :left, current_salary: "54000.5")

        get "/api/v1/employees"

        expect(response.parsed_body["employees"].first).to eq(employee_json(employee))
      end

      def employee_json(employee)
        {
          "id" => employee.id,
          "employee_code" => employee.employee_code,
          "full_name" => employee.full_name,
          "email" => employee.email,
          "job_title" => employee.job_title.name,
          "department" => employee.department.name,
          "country" => { "code" => employee.country.code, "name" => employee.country.name },
          "currency" => employee.currency.code,
          "current_salary" => "54000.50",
          "status" => "left",
          "hire_date" => employee.hire_date.iso8601,
          "left_on" => employee.left_on&.iso8601
        }
      end

      it "runs the same number of queries for any page size" do
        create_list(:employee, 2)
        few = count_queries { get "/api/v1/employees" }
        create_list(:employee, 20)
        many = count_queries { get "/api/v1/employees" }

        expect(many).to eq(few)
      end
    end
  end

  describe "GET /api/v1/employees with search, filters and sort" do
    before { log_in }

    context "with search and filters" do
      let(:country) { create(:country) }
      let!(:match) { create(:employee, full_name: "Ana Lima", country:) }

      before do
        create(:employee, full_name: "Ana Souza")
        create(:employee, :left, full_name: "Ana Lima", country:)
      end

      it "returns only the matches and counts only them", :aggregate_failures do
        get "/api/v1/employees", params: { q: "ana", country_id: country.id, status: "active" }

        expect(response.parsed_body["employees"].pluck("id")).to eq([ match.id ])
        expect(response.parsed_body["meta"]).to include("total_count" => 1, "total_pages" => 1)
      end
    end

    context "when sorting by salary" do
      let!(:high) { create(:employee, current_salary: "90000.00") }
      let!(:middle) { create(:employee, current_salary: "60000.00") }

      before { create(:employee, current_salary: "40000.00") }

      it "returns the highest first, a page at a time", :aggregate_failures do
        get "/api/v1/employees", params: { sort: "salary", direction: "desc", per_page: 2 }

        expect(response.parsed_body["employees"].pluck("id")).to eq([ high.id, middle.id ])
        expect(response.parsed_body["meta"]).to include("total_count" => 3, "total_pages" => 2)
      end
    end

    it "ignores filter values that are lists or objects", :aggregate_failures do
      employee = create(:employee)

      get "/api/v1/employees?q[]=x&country_id[x]=1&status[]=left"

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["employees"].pluck("id")).to eq([ employee.id ])
    end

    it "runs the same number of queries when sorting by salary" do
      create_list(:employee, 2)
      few = count_queries { get "/api/v1/employees", params: { sort: "salary" } }
      create_list(:employee, 20)
      many = count_queries { get "/api/v1/employees", params: { sort: "salary" } }

      expect(many).to eq(few)
    end
  end
end
