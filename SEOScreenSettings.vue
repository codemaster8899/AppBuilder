<template>
  <section class="side-view seo-settings">
    <header>
      <p>SEO screen settings
        <a :href="helpLink" target="_blank" class="help-icon">
          <i class="fa fa-question-circle-o"></i>
        </a>
      </p>
      <a href="#" class="closeSideView" v-link="{ name: 'appEdit' }"><i class="fa fa-times-thin fa-2x"></i></a>
    </header>
    <form @submit.prevent="updatePageSEO(false)" class="seo-form">
      <div class="main-element">
        <div class="checkbox checkbox-icon">
          <input type="checkbox" name="pageSEOEnabled" v-model="pageSEOEnabled" id="pageSEOEnabled" :disabled="!seoEnabled" />
          <label for="pageSEOEnabled">
            <span class="check"><i class="fa fa-check"></i></span>
            <span class="hide-field">Add search settings to this page</span>
          </label>
        </div>
        <div v-if="!seoEnabled">
          <p class="alert alert-warning" style="margin-bottom: 0;">Search settings for this page are disabled. Turn on the SEO feature in <a href="#" @click.prevent="appSettings">app settings</a> to enable them.</p>
        </div>
        <br>
        <div>
          <div class="row">
            <div class="col-xs-5">
              <label class="control-label" for="title">Title</label>
            </div>
            <div class="clearfix col-xs-12">
              <p>This will be the title of the result on search engines.</p>
              <input class="form-control" id="title" type="text" maxlength="40" v-model="title" :disabled="areScreenSEOFieldsDisabled" :class="{'seo-cursor-default': areScreenSEOFieldsDisabled}" />
              <div class="help-block text-right">Max 40 characters.</div>
            </div>
          </div>
          <div class="row">
            <div class="col-xs-5">
              <label class="control-label" for="description">Description</label>
            </div>
            <div class="col-xs-12">
              <p>This will be the summary of the search result.</p>
              <textarea rows="7" class="form-control" id="description" maxlength="160" style="resize: none;" v-model="description" :disabled="areScreenSEOFieldsDisabled" :class="{'seo-cursor-default': areScreenSEOFieldsDisabled}"> </textarea>
              <p class="help-block text-right">Max 160 characters.</p>
            </div>
          </div>
          <div class="row">
            <div class="col-xs-5">
              <label class="control-label" for="htmlTags">HTML Tags</label>
            </div>
            <div class="col-xs-12">
              <p>Include the complete HTML tags you would like incorporated within the <code>&lt;head&gt;</code> tag of this screen.</p>
              <textarea v-el:htmlmetatags rows="7" class="form-control" id="htmlTags" style="resize: none;" v-model="htmlTags" :disabled="areScreenSEOFieldsDisabled"> </textarea>
              <p type="danger" class="text-danger help-block" v-if="error && error.includes('tags')">{{ error }}</p>
            </div>
          </div>
          <br>
          <div class="row">
            <div class="col-xs-5">
              <label class="control-label" for="pagePath">Screen path</label>
            </div>
            <div class="col-xs-12">
              <p>The unique URL path is for this screen (e.g., about-us), which becomes part of the full URL. Avoid spaces, special characters, or duplicates.</p>
              <input class="form-control" id="pagePath" type="text" v-model="pagePath" @input="validateScreenPath" placeholder="about-us" :disabled="areScreenSEOFieldsDisabled" :class="{'seo-cursor-default': areScreenSEOFieldsDisabled }" />
              <p type="danger" class="text-danger help-block" v-if="error &&  error.includes('path')">{{ error }}</p>
              <p type="danger" class="text-danger help-block" v-if="pagePathError">{{ pagePathError }}</p>
            </div>
          </div>
          <br>
          <div class="row seo-screen-note">
            <p class="col-xs-12">Note: Your app needs to be published to apply changes.</p>
            <p type="danger" class="col-xs-12 text-danger help-block" v-if="error && !error.includes('path') && !error.includes('tags')">{{ error }}</p>
          </div>
        </div>
      </div>
      <footer v-if="seoEnabled && pageSEOEnabled" class="seo-footer">
        <button class="btn btn-primary" type="submit">Save & Close</button>
        <button @click="onCancel" class="btn btn-secondary">Cancel</button>
      </footer>
    </form>
  </section>
</template>

<script>
import { trackEvent } from '../../libs/tracking';
import { getSupportLink } from '../../libs/support';
import { state, setAppContext, setOverlay, getApp } from '../../store';
import apps from '../../resources/apps';
import pages from '../../resources/pages';
import codemirror from 'codemirror';
import 'codemirror/lib/codemirror.css';
import 'codemirror/mode/htmlmixed/htmlmixed';
import 'codemirror/addon/display/autorefresh';
import 'codemirror/addon/edit/matchbrackets';
import 'codemirror/addon/selection/active-line';


export default {
  data() {
    return {
      state,
      error: '',
      isSaving: false,
      pageSEOEnabled: false,
      title: state.page.title,
      description: '',
      pagePath: '',
      htmlTags: '',
      htmlTagsEditor: null,
      areChangesDiscarded: true,
      seoSettingsBackendData: {},
      pagePathError: null,
      seoEnabled: false
    };
  },
  created() {
    this.$nextTick(() => {
      apps.getAppSEO(state.app.id)
        .then((appSEOData) => {
          this.seoEnabled = appSEOData.seoEnabled;
        })
        .catch((error) => {
          console.error('Error getting App SEO settings:', error);
        })
        .finally(() => {
          this.getPageSEO();
          this.setupCodeEditor();
        });
    });
    setAppContext('edit');
  },
  computed: {
    helpLink() {
      return getSupportLink('add-components');
    },
    currentApp() {
      return getApp();
    },
    appSettingsHelpLink() {
      return getSupportLink('app-settings');
    },
    areScreenSEOFieldsDisabled() {
      return !this.seoEnabled || !this.pageSEOEnabled;
    }
  },
  watch: {
    pageSEOEnabled(newVal) {
      if (this.htmlTagsEditor) {
        this.htmlTagsEditor.setOption('readOnly', !newVal || !this.seoEnabled ? 'nocursor' : false);
      }

      if (newVal === false && this.seoEnabled) {
        this.title = this.seoSettingsBackendData.title || state.page.title;
        this.description = this.seoSettingsBackendData.description || '';
        this.pagePath = this.seoSettingsBackendData.pagePath || '';
        this.htmlTags = this.seoSettingsBackendData.htmlTags || '';

        if (this.htmlTagsEditor) {
          this.htmlTagsEditor.setValue(this.seoSettingsBackendData.htmlTags || '');
        }

        this.updatePageSEO(true);
        this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.pageSEOEnabled);
      } else if (newVal === false && !this.seoEnabled && this.seoSettingsBackendData.pageSEOEnabled) {
        return;
      } else {
        this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.pageSEOEnabled);
      }
    },
    title(newVal) {
      this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.title, 'title');
    },
    description(newVal) {
      this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.description);
    },
    pagePath(newVal) {
      this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.pagePath);
    },
    htmlTags(newVal) {
      this.checkUnsavedChanges(newVal, this.seoSettingsBackendData.htmlTags);
    },
    'state.ui.haveUnsavedChanges'(newVal) {
      if (!newVal && !this.areChangesDiscarded) {
        this.getPageSEO();
      }
    },
    'state.app.settings.seoEnabled'(newVal) {
      this.seoEnabled = newVal;
      this.getPageSEO();
    }
  },
  methods: {
    getPageSEO() {
      pages.getPageSEO(state.app.id, state.page.id).then((response) => {
        this.pageSEOEnabled = this.seoEnabled ? response.pageSEOEnabled : false;
        this.title = response.title ? response.title : state.page.title;
        this.description = response.description || '';
        this.pagePath = response.pagePath || '';
        this.htmlTagsEditor.setValue(response.htmlTags || '');
        this.htmlTags = response.htmlTags || '';
        this.seoSettingsBackendData = response;
      }, (error) => {
        this.isSaving = false;
        console.error('Error getting Page SEO data:', error);
      });
    },
    updatePageSEO(skipClose) {
      if (!this.validateScreenPath()) {
        return;
      }

      const formData = {
        pageSEOEnabled: this.pageSEOEnabled,
        title: this.title,
        description: this.description,
        pagePath: this.pagePath,
        htmlTags: this.htmlTags
      };

      this.isSaving = true;

      pages.updatePageSEO(state.app.id, state.page.id, formData).then(() => {
        this.isSaving = false;
        this.saveSuccess = true;
        setTimeout(() => {
          this.saveSuccess = false;
        }, 1000);

        if (!skipClose) {
          this.onCancel();
        }

        state.ui.haveUnsavedChanges = false;
      }, (error) => {
        state.ui.haveUnsavedChanges = true;
        this.isSaving = false;

        this.error = error.body.message;
      });
    },
    onCancel() {
      state.ui.haveUnsavedChanges = false;
      state.ui.isCancelButtonClicked = true;
      this.$router.go({
        name: 'appEdit',
        exact: true,
        query: {
          page: state.page.id
        }
      });
    },
    setupCodeEditor() {
      const element = this.$els.htmlmetatags;

      if (!element) {
        return;
      }

      if (this.htmlTagsEditor) {
        return;
      }

      const config = {
        mode: 'htmlmixed',
        autoRefresh: true,
        lineNumbers: true,
        matchBrackets: true,
        gutters: ['CodeMirror-lint-markers'],
        lint: true,
        readOnly: !this.pageSEOEnabled || !this.seoEnabled ? 'nocursor' : false
      };

      this.htmlTagsEditor = codemirror.fromTextArea(element, config);

      this.$nextTick(() => {
        this.htmlTagsEditor.refresh();
      });

      this.htmlTagsEditor.on('change', () => {
        this.htmlTags = this.htmlTagsEditor.getValue();
      });
    },
    checkUnsavedChanges(newVal, backEndVal, fieldName) {
      // If there's a saved value (backEndVal is defined), compare it with newVal
      if (backEndVal !== undefined) {
        state.ui.haveUnsavedChanges = backEndVal !== newVal;
        this.areChangesDiscarded = backEndVal === newVal;

        return;
      }

      // Handle cases when backEndVal is undefined (no saved value in BE)
      if (fieldName === 'title' && newVal !== state.page.title) {
        state.ui.haveUnsavedChanges = true;
        this.areChangesDiscarded = false;


        return;
      }

      if (newVal === false || (newVal && fieldName !== 'title' && newVal !== true)) {
        state.ui.haveUnsavedChanges = true;
        this.areChangesDiscarded = false;


        return;
      }

      state.ui.haveUnsavedChanges = false;
      this.areChangesDiscarded = true;
    },
    validateScreenPath() {
      this.pagePathError = null;

      if (this.pagePath === undefined || !this.pagePath.trim()) {
        return true;
      }

      const validPathRegex = /^[a-zA-Z0-9-_]+$/;

      if (!validPathRegex.test(this.pagePath)) {
        this.pagePathError = 'Screen path must not include spaces or special characters. Please use only letters, numbers, hyphens, and underscores.';

        return false;
      }

      return true;
    },
    appSettings() {
      setOverlay('app-settings', {
        size: 'large',
        title: 'App Settings',
        appId: this.currentApp.id,
        helpLink: this.appSettingsHelpLink,
        section: 'appSeo'
      });

      trackEvent({
        category: 'app_settings',
        action: 'open'
      });
    }
  }
};
</script>
